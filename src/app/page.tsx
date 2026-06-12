import { AppHeader } from "@/components/app-header";
import { CameraCapture } from "./camera-capture";

export default function HomePage() {
  return (
    <>
      <AppHeader />
      <main className="flex-1 flex flex-col">
        <CameraCapture />
      </main>
    </>
  );
}
