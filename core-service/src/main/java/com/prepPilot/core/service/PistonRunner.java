package com.prepPilot.core.service;

import com.prepPilot.core.model.CodeLanguage;
import com.prepPilot.core.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;

@Service
public class PistonRunner {
    private final RestClient client;

    public PistonRunner(@Value("${app.piston.url:http://127.0.0.1:2000}") String url) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2000);
        factory.setReadTimeout(30000);
        client = RestClient.builder().baseUrl(url).requestFactory(factory).build();
    }

    record Source(String name, String content) {}
    record Request(String language, String version, List<Source> files, String stdin,
                   int run_timeout, long run_memory_limit) {}
    record Response(Stage compile, Stage run) {}
    record Stage(Integer code, String status, String signal, String stdout, String stderr, Integer wall_time) {}

    Stage run(CodeLanguage language, String source, String input, int timeoutMs, int memoryMb) {
        var payload = new Request(language.runtime, language.version, List.of(new Source(language.filename, source)), input,
                timeoutMs, memoryMb * 1024L * 1024);
        try {
            var response = client.post().uri("/api/v2/execute").body(payload).retrieve().body(Response.class);
            if (response != null && response.compile() != null) {
                var compile = response.compile();
                if ("XX".equals(compile.status())) throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Compiler unavailable");
                if (compile.status() != null || compile.signal() != null || !Integer.valueOf(0).equals(compile.code())) {
                    String diagnostic = compile.stderr() == null || compile.stderr().isBlank()
                            ? compile.stdout() : compile.stderr();
                    return new Stage(compile.code(), "COMPILE_ERROR", compile.signal(), "", diagnostic, null);
                }
            }
            if (response != null && response.run() != null && !"XX".equals(response.run().status())) {
                return response.run();
            }
        } catch (RestClientException ex) {
            // Upstream errors can contain execution details. Keep them out of student responses.
        }
        throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Code runner unavailable. Please retry.");
    }
}
