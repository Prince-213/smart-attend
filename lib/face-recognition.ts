import * as faceapi from "face-api.js";

/** Lower distance = better match. face-api default threshold is 0.6 */
export const MATCH_THRESHOLD = 0.55;

let modelsLoaded = false;
let modelsLoading: Promise<void> | null = null;

export async function loadFaceModels(): Promise<void> {
  if (modelsLoaded) return;
  if (modelsLoading) return modelsLoading;

  modelsLoading = (async () => {
    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromUri("/models"),
      faceapi.nets.faceRecognitionNet.loadFromUri("/models"),
      faceapi.nets.faceLandmark68Net.loadFromUri("/models"),
    ]);
    modelsLoaded = true;
  })();

  return modelsLoading;
}

export interface FaceLabelInput {
  label: string;
  imageUrls: string[];
}

export async function buildFaceMatcher(
  labels: FaceLabelInput[],
): Promise<faceapi.FaceMatcher | null> {
  const labeledDescriptors = await Promise.all(
    labels.map(async ({ label, imageUrls }) => {
      const descriptions: Float32Array[] = [];

      for (const url of imageUrls) {
        try {
          const img = await faceapi.fetchImage(url);
          const detection = await faceapi
            .detectSingleFace(img)
            .withFaceLandmarks()
            .withFaceDescriptor();

          if (detection?.descriptor) {
            descriptions.push(detection.descriptor);
          }
        } catch (err) {
          console.warn(`Skipping face image for ${label}:`, url, err);
        }
      }

      return new faceapi.LabeledFaceDescriptors(label, descriptions);
    }),
  );

  const valid = labeledDescriptors.filter((l) => l.descriptors.length > 0);
  if (valid.length === 0) return null;

  return new faceapi.FaceMatcher(valid, MATCH_THRESHOLD);
}

export function isValidMatch(
  result: faceapi.FaceMatch,
  targetLabel: string,
): boolean {
  return (
    result.label === targetLabel &&
    result.label !== "unknown" &&
    result.distance < MATCH_THRESHOLD
  );
}

export function resetFaceModels() {
  modelsLoaded = false;
  modelsLoading = null;
}
