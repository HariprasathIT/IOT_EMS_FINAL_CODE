import { useEffect } from "react";
import { io } from "socket.io-client";

export default function useDeviceSocket(callback) {
  useEffect(() => {
    const socket = io("http://192.168.29.45:5000", { // 🔥 PUT YOUR PI IP
      transports: ["websocket"],
    });

    socket.on("connect", () => {
      console.log("✅ Socket Connected:", socket.id);
    });

    socket.on("sensor-data", (data) => {
      console.log("📡 Live Data:", data);
      callback(data);
    });

    socket.on("device-alert", (alert) => {
      console.log("🚨 Alert:", alert);
    });

    socket.on("disconnect", () => {
      console.log("❌ Socket Disconnected");
    });

    return () => socket.disconnect();
  }, [callback]);
}