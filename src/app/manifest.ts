import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "青理知库 QUT-Hub",
    short_name: "青理知库",
    description: "青岛理工大学学习资源共享与在线批注笔记平台",
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#0e4699",
    lang: "zh-CN",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
