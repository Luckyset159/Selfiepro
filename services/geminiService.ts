// Fix: Add Chat to imports
import { GoogleGenAI, Modality, Chat } from '@google/genai';

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

/**
 * Transforms a selfie into a professional photo using gemini-2.5-flash-image.
 * @param base64Image The base64 encoded selfie image.
 * @param stylePromptSuffix A string describing the desired style.
 * @param background An object describing the selected background.
 * @param customPrompt Optional string with user-defined edits.
 * @returns A promise that resolves to an array of two base64 encoded image strings.
 */
export const transformSelfie = async (
    base64Image: string,
    stylePromptSuffix: string,
    background: { type: 'predefined' | 'custom', value: string, promptDescription?: string } | null,
    customPrompt?: string
): Promise<string[]> => {
    const model = 'gemini-2.5-flash-image';
    
    let textPrompt = `Task: Transform the provided selfie into a professional photo.
Instructions:
1.  **Preserve Identity**: The person's facial features, hair, and identity must be preserved exactly as in the original selfie. Do not change their face or body shape.
2.  **Set Style & Clothing**: Transform the person's appearance to match a professional ${stylePromptSuffix}. This includes **changing their clothing** to the specified attire (e.g., 'formal suit'). The new clothing should look natural and fit the person's body. The overall image should have a professional quality.
3.  **Apply Studio Lighting**: Apply professional studio lighting effects, simulating a key light and a softbox to create a balanced, flattering three-dimensional look. Adjust brightness and contrast to enhance facial features naturally.`;

    const allParts: any[] = [
        {
            inlineData: {
                data: base64Image.split(',')[1], // Remove the data URI prefix
                mimeType: 'image/jpeg',
            },
        }
    ];

    if (background?.type === 'custom') {
        textPrompt += `\n4. **Set Background**: Seamlessly composite the person from the selfie (first image) onto the background provided in the second image. The lighting on the person must be adjusted to match the lighting of the new background for a realistic result.`;
        allParts.push({
            inlineData: {
                data: background.value.split(',')[1],
                mimeType: background.value.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
            }
        });
    } else {
        const backgroundDescription = background?.promptDescription || 'a neutral, professional studio background';
        textPrompt += `\n4. **Set Background**: Place the person on the following background: ${backgroundDescription}. The background should be seamless and realistically composited.`;
    }

    if (customPrompt && customPrompt.trim() !== '') {
        textPrompt += `\n5. **Apply Custom Edits**: Incorporate the following user-specified edits: "${customPrompt}". These edits should be applied naturally and cohesively with the overall style.`;
    }


    allParts.push({ text: textPrompt });
    const contents = { parts: allParts };

    // Generate two images in parallel
    const promises = [
        ai.models.generateContent({ model, contents, config: { responseModalities: [Modality.IMAGE] } }),
        ai.models.generateContent({ model, contents, config: { responseModalities: [Modality.IMAGE] } })
    ];

    const responses = await Promise.all(promises);

    const resultImages: string[] = responses.map(response => {
        const imagePart = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);
        if (imagePart && imagePart.inlineData) {
            return `data:image/png;base64,${imagePart.inlineData.data}`;
        }
        throw new Error("Image generation failed, no image data in response.");
    });
    
    return resultImages;
};

// Fix: Add generateImage function for use in ImageGenerator component.
/**
 * Generates an image based on a text prompt.
 * @param prompt The text prompt for image generation.
 * @returns A promise that resolves to a base64 encoded image string.
 */
export const generateImage = async (prompt: string): Promise<string> => {
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: prompt,
        config: {
          numberOfImages: 1,
          outputMimeType: 'image/jpeg',
        },
    });

    const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
    return base64ImageBytes;
};

// Fix: Add createChat function for use in ChatBot component.
/**
 * Creates a new chat session.
 * @returns A Chat object.
 */
export const createChat = (): Chat => {
    return ai.chats.create({
      model: 'gemini-2.5-flash',
    });
};

// Fix: Add textToSpeech function for use in ChatBot component.
/**
 * Converts text to speech.
 * @param text The text to convert.
 * @returns A promise that resolves to a base64 encoded audio string.
 */
export const textToSpeech = async (text: string): Promise<string> => {
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
          },
        },
      });
      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
          throw new Error("Text-to-speech generation failed, no audio data in response.");
      }
      return base64Audio;
};
