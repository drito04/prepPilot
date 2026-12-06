package com.prepPilot.core.service;

import com.prepPilot.core.exception.ApiException;
import com.prepPilot.core.model.CodeLanguage;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

class PistonRunnerTest {
    private HttpServer server;

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    private PistonRunner startServer(int statusCode, String jsonBody) throws IOException {
        return startServer(new AtomicInteger(statusCode), new AtomicReference<>(jsonBody), new AtomicReference<>());
    }

    private PistonRunner startServer(AtomicInteger statusCode, AtomicReference<String> jsonBody,
                                     AtomicReference<String> capturedRequest) throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api/v2/execute", exchange -> {
            byte[] reqBytes = exchange.getRequestBody().readAllBytes();
            capturedRequest.set(new String(reqBytes, StandardCharsets.UTF_8));
            byte[] respBytes = jsonBody.get().getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(statusCode.get(), respBytes.length);
            try (var out = exchange.getResponseBody()) {
                out.write(respBytes);
            }
        });
        server.start();
        return new PistonRunner("http://127.0.0.1:" + server.getAddress().getPort());
    }

    @Test
    void roundsFloatingWallTimeAndNormalizesNullStreams() throws IOException {
        var captured = new AtomicReference<String>();
        var runner = startServer(
                new AtomicInteger(200),
                new AtomicReference<>("""
                        {
                          "compile": {"code": 0, "status": null, "signal": null, "stdout": "", "stderr": "", "wall_time": 1200.4},
                          "run": {"code": 0, "status": null, "signal": null, "stdout": null, "stderr": null, "wall_time": 289.99999999999994}
                        }
                        """),
                captured
        );

        var stage = runner.run(CodeLanguage.JAVA, "public class Main {}", "2 3\n", 5000, 256);

        assertEquals(0, stage.code());
        assertNull(stage.status());
        assertEquals("", stage.stdout());
        assertEquals("", stage.stderr());
        assertEquals(290, stage.wall_time());
        assertTrue(captured.get().contains("\"name\":\"Main.java\""));
        assertTrue(captured.get().contains("\"run_timeout\":5000"));
        assertTrue(captured.get().contains("\"run_memory_limit\":268435456"));
    }

    @Test
    void returnsCompileErrorDiagnosticsAndFallsBackToMessageOnCompileTimeout() throws IOException {
        var runner = startServer(200, """
                {
                  "compile": {"code": 1, "status": "RE", "signal": null, "stdout": "", "stderr": "Main.java:1: error: bad", "wall_time": 800},
                  "run": {"code": 1, "status": "RE", "signal": null, "stdout": "", "stderr": "Main.java:1: error: bad", "wall_time": 800}
                }
                """);

        var error = runner.run(CodeLanguage.JAVA, "broken", "", 2000, 256);
        assertEquals("COMPILE_ERROR", error.status());
        assertEquals("Main.java:1: error: bad", error.stderr());
        assertNull(error.wall_time());

        tearDown();
        runner = startServer(200, """
                {
                  "compile": {"code": null, "status": "TO", "signal": "SIGKILL", "stdout": "", "stderr": "", "message": "Time limit exceeded", "wall_time": 20001}
                }
                """);

        var timeout = runner.run(CodeLanguage.CPP, "int main(){}", "", 2000, 256);
        assertEquals("COMPILE_ERROR", timeout.status());
        assertEquals("SIGKILL", timeout.signal());
        assertEquals("Time limit exceeded", timeout.stderr());
    }

    @Test
    void mapsInternalAndUpstreamFailuresToServiceUnavailable() throws IOException {
        var internalRunner = startServer(200, """
                {
                  "compile": {"code": null, "status": "XX", "message": "internal error"}
                }
                """);
        var compileEx = assertThrows(ApiException.class,
                () -> internalRunner.run(CodeLanguage.CPP, "int main(){}", "", 2000, 256));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, compileEx.getStatus());
        assertEquals("Compiler unavailable", compileEx.getMessage());

        tearDown();
        var upstreamRunner = startServer(502, "{\"message\":\"bad gateway\"}");
        var upstreamEx = assertThrows(ApiException.class,
                () -> upstreamRunner.run(CodeLanguage.PYTHON, "print(1)", "", 2000, 256));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, upstreamEx.getStatus());
        assertEquals("Code runner unavailable. Please retry.", upstreamEx.getMessage());
    }
}
