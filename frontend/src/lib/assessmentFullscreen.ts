export async function enterAssessmentFullscreen() {
  if (document.fullscreenElement !== document.documentElement) {
    await document.documentElement.requestFullscreen();
  }
}

export function leaveAssessmentFullscreen() {
  if (document.fullscreenElement === document.documentElement) {
    void document.exitFullscreen().catch(() => {});
  }
}
