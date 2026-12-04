package com.prepPilot.core.model;

public enum CodeLanguage {
    PYTHON("python", "3.x", "main.py"),
    JAVA("java", "*", "Main.java"),
    CPP("c++", "*", "main.cpp");

    public final String runtime;
    public final String version;
    public final String filename;

    CodeLanguage(String runtime, String version, String filename) {
        this.runtime = runtime;
        this.version = version;
        this.filename = filename;
    }
}
