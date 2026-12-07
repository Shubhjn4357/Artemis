import { Config } from "@remotion/cli/config";

// Limit concurrency to 2 to stay well within 8GB RAM on Windows 11
Config.setConcurrency(2);
Config.setChromiumOpenGlRenderer("angle");
Config.setPixelFormat("yuva420p");
Config.setVideoImageFormat("png");
Config.setCodec("vp8");

