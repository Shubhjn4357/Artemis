import { IPhoneCameraStudio } from "@/components/camera/iphone-camera-studio";
import { LocalModelHub } from "@/components/models/local-model-hub";

export default function CameraPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">Camera Studio</h1>
        <p className="text-xs text-muted-foreground">
          iPhone-inspired creator capture with hardware capability detection, teleprompter, and local AI model hub.
        </p>
      </div>
      <IPhoneCameraStudio />
      <LocalModelHub />
    </div>
  );
}
