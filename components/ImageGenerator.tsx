
import React, { useState } from 'react';
import { generateImage } from '../services/geminiService';
import SpinnerIcon from './icons/SpinnerIcon';
import SparklesIcon from './icons/SparklesIcon';
import DownloadIcon from './icons/DownloadIcon';

const ImageGenerator: React.FC = () => {
    const [prompt, setPrompt] = useState<string>('A photorealistic image of a majestic lion wearing a crown, sitting on a throne on the moon.');
    const [generatedImage, setGeneratedImage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const handleGenerate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!prompt) return;

        setIsLoading(true);
        setGeneratedImage(null);
        setError(null);
        try {
            const imageB64 = await generateImage(prompt);
            setGeneratedImage(`data:image/jpeg;base64,${imageB64}`);
        } catch (err) {
            console.error(err);
            setError("Failed to generate the image. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-col items-center">
            <h2 className="text-2xl font-bold text-center mb-6">Image Generator</h2>
            <form onSubmit={handleGenerate} className="w-full max-w-lg mb-6">
                <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe the image you want to create..."
                    className="w-full p-3 bg-gray-700 rounded-lg border-2 border-gray-600 focus:border-indigo-500 focus:ring-indigo-500 transition-colors resize-none"
                    rows={3}
                />
                <button type="submit" disabled={isLoading || !prompt} className="mt-4 w-full flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 transition-colors disabled:bg-indigo-800 disabled:cursor-not-allowed">
                    {isLoading ? <SpinnerIcon /> : <SparklesIcon />}
                    {isLoading ? 'Generating...' : 'Generate Image'}
                </button>
            </form>

            {error && <p className="text-red-400 mt-4">{error}</p>}
            
            {isLoading && (
                <div className="mt-6 flex flex-col items-center">
                    <SpinnerIcon />
                    <p className="mt-2 text-gray-400">Creating your image...</p>
                </div>
            )}

            {generatedImage && (
                <div className="mt-6 w-full max-w-lg">
                    <h3 className="text-lg font-semibold mb-4 text-center">Generated Image</h3>
                    <div className="bg-gray-900 p-2 rounded-lg shadow-lg">
                        <img src={generatedImage} alt="Generated from prompt" className="rounded-md w-full" />
                    </div>
                    <a
                        href={generatedImage}
                        download={`generated-image-${Date.now()}.jpg`}
                        className="mt-4 w-full flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-500 transition-colors"
                    >
                        <DownloadIcon /> Download Image
                    </a>
                </div>
            )}
        </div>
    );
};

export default ImageGenerator;
