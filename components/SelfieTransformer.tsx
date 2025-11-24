
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { PhotoStyle } from '../types';
import { transformSelfie } from '../services/geminiService';
import { blobToBase64 } from '../utils/fileUtils';
import CameraIcon from './icons/CameraIcon';
import SparklesIcon from './icons/SparklesIcon';
import SpinnerIcon from './icons/SpinnerIcon';
import DownloadIcon from './icons/DownloadIcon';
import UploadIcon from './icons/UploadIcon';

type Step = 'style-select' | 'background-select' | 'capture' | 'generating' | 'result';

const PHOTO_STYLES: PhotoStyle[] = [
    { id: 'resume', name: 'Resume/CV', promptSuffix: 'headshot for a Resume/CV, wearing a formal suit', imageUrl: 'https://storage.googleapis.com/aistudio-selfie-pro-assets/style-resume-cv.jpg' },
    { id: 'linkedin', name: 'LinkedIn', promptSuffix: 'headshot for a LinkedIn profile, wearing business casual attire', imageUrl: 'https://storage.googleapis.com/aistudio-selfie-pro-assets/style-linkedin.jpg' },
    { id: 'corporate', name: 'Corporate Leader', promptSuffix: 'corporate headshot for an executive profile, wearing a sharp, dark business suit, exuding confidence and authority', imageUrl: 'https://storage.googleapis.com/aistudio-selfie-pro-assets/style-corporate.jpg' },
    { id: 'tech', name: 'Friendly Techie', promptSuffix: 'approachable headshot for a tech professional, wearing a smart casual branded polo shirt or stylish t-shirt under a blazer', imageUrl: 'https://storage.googleapis.com/aistudio-selfie-pro-assets/style-techie.jpg' },
    { id: 'creative', name: 'Creative Pro', promptSuffix: 'creative headshot for a portfolio, with artistic flair and lighting', imageUrl: 'https://storage.googleapis.com/aistudio-selfie-pro-assets/style-creative.jpg' },
    { id: 'author', name: 'Author/Speaker', promptSuffix: 'thoughtful and engaging headshot for an author or speaker, with soft, natural lighting, wearing smart casual attire', imageUrl: 'https://storage.googleapis.com/aistudio-selfie-pro-assets/style-author.jpg' },
    { id: 'healthcare', name: 'Healthcare Pro', promptSuffix: 'professional and trustworthy headshot for a healthcare professional, wearing medical scrubs or a white coat', imageUrl: 'https://storage.googleapis.com/aistudio-selfie-pro-assets/style-healthcare.jpg' },
    { id: 'formal', name: 'Formal Portrait', promptSuffix: 'classic formal portrait with elegant attire and dramatic lighting', imageUrl: 'https://storage.googleapis.com/aistudio-codelab-assets/portrait_preset.jpeg' },
];

const PREDEFINED_BACKGROUNDS = [
    { id: 'grey', name: 'Studio Grey', imageUrl: 'https://storage.googleapis.com/maker-suite-images/image-maker/preset_images/studio_grey.png', promptDescription: 'a plain, light grey studio background' },
    { id: 'gradient', name: 'Subtle Gradient', imageUrl: 'https://storage.googleapis.com/maker-suite-images/image-maker/preset_images/subtle_gradient.png', promptDescription: 'a subtle, dark blue to grey gradient background' },
    { id: 'office', name: 'Blurred Office', imageUrl: 'https://storage.googleapis.com/maker-suite-images/image-maker/preset_images/blurred_office.png', promptDescription: 'a modern, out-of-focus office setting' },
    { id: 'outdoor', name: 'Natural Blur', imageUrl: 'https://storage.googleapis.com/maker-suite-images/image-maker/preset_images/natural_blur.png', promptDescription: 'a softly blurred natural outdoor scene' },
];

const ASPECT_RATIOS = [
    { id: '1:1', name: 'Square', value: 1 / 1 },
    { id: '3:4', name: 'Portrait', value: 3 / 4 },
    { id: '9:16', name: 'Story', value: 9 / 16 },
];

const SelfieTransformer: React.FC = () => {
    const [step, setStep] = useState<Step>('style-select');
    const [selectedStyle, setSelectedStyle] = useState<PhotoStyle | null>(null);
    const [selectedBackground, setSelectedBackground] = useState<{ type: 'predefined' | 'custom', value: string, promptDescription?: string } | null>(null);
    const [selfie, setSelfie] = useState<string | null>(null);
    const [customPrompt, setCustomPrompt] = useState<string>('');
    const [generatedImages, setGeneratedImages] = useState<string[]>([]);
    const [selectedGeneratedImage, setSelectedGeneratedImage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isHighRes, setIsHighRes] = useState<boolean>(false);
    const [aspectRatio, setAspectRatio] = useState<string>('1:1');
    const [brightness, setBrightness] = useState<number>(100);
    const [contrast, setContrast] = useState<number>(100);

    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const startCamera = useCallback(async () => {
        try {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop());
            }

            const selectedRatio = ASPECT_RATIOS.find(r => r.id === aspectRatio)?.value || 1;
            
            const constraints: MediaStreamConstraints = {
                video: {
                    facingMode: 'user',
                    aspectRatio: { ideal: selectedRatio },
                    ...(isHighRes ? {
                        width: { ideal: 1920 },
                        height: { ideal: 1080 }
                    } : {
                        width: { ideal: 1280 },
                        height: { ideal: 720 }
                    })
                }
            };

            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            streamRef.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
        } catch (err) {
            console.error("Error accessing camera: ", err);
            setError("Could not access camera. Please check permissions. If the issue persists, your device may not support the selected resolution.");
        }
    }, [isHighRes, aspectRatio]);

    const stopCamera = useCallback(() => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
    }, []);
    
    useEffect(() => {
        if (step === 'capture' && !selfie) {
            startCamera();
        } else {
            stopCamera();
        }

        return () => {
            stopCamera();
        };
    }, [step, selfie, startCamera, stopCamera]);


    const handleStyleSelect = (style: PhotoStyle) => {
        setSelectedStyle(style);
        setStep('background-select');
    };

    const handleBackgroundSelect = (bg: typeof PREDEFINED_BACKGROUNDS[0]) => {
        setSelectedBackground({ type: 'predefined', value: bg.id, promptDescription: bg.promptDescription });
        setStep('capture');
    };

    const handleCustomBackgroundClick = () => {
        fileInputRef.current?.click();
    };

    const handleCustomBackgroundUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            try {
                const base64 = await blobToBase64(file) as string;
                setSelectedBackground({ type: 'custom', value: base64 });
                setStep('capture');
            } catch (err) {
                console.error("Error reading file:", err);
                setError("Could not upload background. Please try another image.");
            }
        }
    };


    const handleCapture = async () => {
        if (videoRef.current && canvasRef.current) {
            const video = videoRef.current;
            const canvas = canvasRef.current;
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const context = canvas.getContext('2d');
            context?.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
            
            const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg'));
            if(blob) {
                const base64Image = await blobToBase64(blob);
                setSelfie(base64Image as string);
                stopCamera();
            }
        }
    };
    
    const handleRetake = () => {
        setSelfie(null);
        setCustomPrompt('');
        setBrightness(100);
        setContrast(100);
        startCamera();
    };

    const handleTransform = async () => {
        if (!selfie || !selectedStyle || !selectedBackground) return;
        setIsLoading(true);
        setStep('generating');
        setError(null);

        const getEditedSelfie = (): Promise<string> => {
            return new Promise((resolve, reject) => {
                if (!selfie || !canvasRef.current) {
                    return reject("Selfie or canvas not available");
                }
                const canvas = canvasRef.current;
                const context = canvas.getContext('2d');
                if (!context) {
                    return reject("Canvas context not available");
                }
                const img = new Image();
                img.onload = () => {
                    canvas.width = img.width;
                    canvas.height = img.height;
                    context.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
                    context.drawImage(img, 0, 0);
                    context.filter = 'none'; // Reset for future use
                    resolve(canvas.toDataURL('image/jpeg'));
                };
                img.onerror = (err) => reject(err);
                img.src = selfie;
            });
        };

        try {
            const editedSelfie = await getEditedSelfie();
            const images = await transformSelfie(editedSelfie, selectedStyle.promptSuffix, selectedBackground, customPrompt);
            setGeneratedImages(images);
            setStep('result');
        } catch (err) {
            console.error(err);
            setError("Failed to generate images. Please try again.");
            setStep('capture'); // Go back to capture step on error
        } finally {
            setIsLoading(false);
        }
    };

    const resetFlow = () => {
        stopCamera();
        setStep('style-select');
        setSelectedStyle(null);
        setSelectedBackground(null);
        setSelfie(null);
        setCustomPrompt('');
        setGeneratedImages([]);
        setSelectedGeneratedImage(null);
        setError(null);
        setBrightness(100);
        setContrast(100);
    };

    const handleDownload = async () => {
        if (!selectedGeneratedImage) return;
        try {
            const response = await fetch(selectedGeneratedImage);
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = `professional_photo_${selectedStyle?.id || 'generated'}.png`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } catch (e) {
            console.error("Download failed:", e);
            setError("Download failed. Please try right-clicking the image and saving it.");
        }
    };

    if (step === 'style-select') {
        return (
            <div>
                <h2 className="text-2xl font-bold text-center mb-6">1. Choose a Photo Style</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {PHOTO_STYLES.map(style => (
                        <button
                            key={style.id}
                            onClick={() => handleStyleSelect(style)}
                            className="relative text-left rounded-lg overflow-hidden transform hover:scale-105 transition-transform duration-300 shadow-lg group h-48 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-indigo-500"
                        >
                            <img
                                src={style.imageUrl}
                                alt={style.name}
                                className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                            />
                            <div className="absolute inset-0 bg-black bg-opacity-40 group-hover:bg-opacity-20 transition-opacity duration-300" aria-hidden="true"></div>
                            <span className="absolute bottom-0 left-0 right-0 p-3 text-center font-semibold text-white bg-gradient-to-t from-black/80 to-transparent">
                                {style.name}
                            </span>
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    if (step === 'background-select') {
        return (
            <div>
                <h2 className="text-2xl font-bold text-center mb-2">2. Select a Background</h2>
                <p className="text-gray-400 mb-6 text-center">Choose a professional background for your {selectedStyle?.name}.</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    {PREDEFINED_BACKGROUNDS.map(bg => (
                        <button key={bg.id} onClick={() => handleBackgroundSelect(bg)} className="text-left bg-gray-700 rounded-lg overflow-hidden transform hover:scale-105 transition-transform duration-300 shadow-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-indigo-500">
                            <img src={bg.imageUrl} alt={bg.name} className="w-full h-32 object-cover" />
                            <span className="block p-3 text-center font-semibold">{bg.name}</span>
                        </button>
                    ))}
                </div>
                <div className="flex flex-col items-center gap-4">
                     <button onClick={handleCustomBackgroundClick} className="w-full max-w-xs px-6 py-3 bg-gray-600 text-white font-semibold rounded-lg hover:bg-gray-500 transition-colors flex items-center justify-center gap-2">
                        <UploadIcon /> Upload Custom
                    </button>
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleCustomBackgroundUpload}
                        className="hidden"
                        accept="image/png, image/jpeg"
                    />
                    <button onClick={() => setStep('style-select')} className="text-gray-400 hover:text-white transition-colors">Back to Styles</button>
                </div>
            </div>
        )
    }

    if (step === 'capture') {
        const aspectRatioClass = {
            '1:1': 'aspect-square',
            '3:4': 'aspect-[3/4]',
            '9:16': 'aspect-[9/16]',
        }[aspectRatio] || 'aspect-square';

        return (
             <div className="flex flex-col items-center">
                <h2 className="text-2xl font-bold text-center mb-2">3. Take Your Selfie</h2>
                <p className="text-gray-400 mb-6 text-center">Position your face in the center and click capture.</p>
                {error && <p className="text-red-400 mb-4 text-center">{error}</p>}
                
                {!selfie && (
                    <div className="w-full max-w-md mb-6 p-4 bg-gray-700/50 rounded-lg">
                        <h4 className="text-lg font-semibold text-center mb-4">Capture Settings</h4>
                        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                            {/* Aspect Ratio */}
                            <div className="flex-1 w-full sm:w-auto">
                                <label className="block text-center text-sm font-medium text-gray-300 mb-2">Aspect Ratio</label>
                                <div className="flex justify-center rounded-md shadow-sm bg-gray-800 p-1">
                                    {ASPECT_RATIOS.map(ratio => (
                                        <button
                                            key={ratio.id}
                                            onClick={() => setAspectRatio(ratio.id)}
                                            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                                                aspectRatio === ratio.id
                                                    ? 'bg-indigo-600 text-white'
                                                    : 'text-gray-300 hover:bg-gray-700'
                                            }`}
                                        >
                                            {ratio.name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* High Resolution Toggle */}
                            <div className="flex-1 w-full sm:w-auto flex flex-col items-center">
                                <label htmlFor="high-res-toggle" className="block text-sm font-medium text-gray-300 mb-2">
                                    High Resolution
                                </label>
                                <button
                                    id="high-res-toggle"
                                    role="switch"
                                    aria-checked={isHighRes}
                                    onClick={() => setIsHighRes(!isHighRes)}
                                    className={`relative inline-flex items-center h-6 rounded-full w-11 transition-colors ${
                                        isHighRes ? 'bg-green-500' : 'bg-gray-600'
                                    }`}
                                >
                                    <span className={`inline-block w-4 h-4 transform bg-white rounded-full transition-transform ${
                                        isHighRes ? 'translate-x-6' : 'translate-x-1'
                                    }`} />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
                
                <div className={`relative w-full max-w-md bg-gray-900 rounded-lg overflow-hidden shadow-lg mb-6 ${aspectRatioClass}`}>
                    {selfie ? (
                        <img src={selfie} alt="Your selfie" className="w-full h-full object-cover" style={{ filter: `brightness(${brightness}%) contrast(${contrast}%)` }} />
                    ) : (
                        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover transform -scale-x-100"></video>
                    )}
                    <canvas ref={canvasRef} className="hidden"></canvas>
                </div>

                {selfie && (
                    <>
                        <div className="w-full max-w-md mb-6">
                            <h3 className="text-xl font-bold text-center mb-4">4. Adjust Image (Optional)</h3>
                            <div className="space-y-4 p-4 bg-gray-700/50 rounded-lg">
                                <div>
                                    <label htmlFor="brightness" className="block text-sm font-medium text-gray-300 mb-1">Brightness</label>
                                    <div className="flex items-center gap-4">
                                        <input
                                            id="brightness"
                                            type="range"
                                            min="50"
                                            max="150"
                                            value={brightness}
                                            onChange={(e) => setBrightness(Number(e.target.value))}
                                            className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                                            aria-label="Brightness"
                                        />
                                        <span className="text-sm text-gray-400 w-8 text-center">{brightness}%</span>
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="contrast" className="block text-sm font-medium text-gray-300 mb-1">Contrast</label>
                                    <div className="flex items-center gap-4">
                                        <input
                                            id="contrast"
                                            type="range"
                                            min="50"
                                            max="150"
                                            value={contrast}
                                            onChange={(e) => setContrast(Number(e.target.value))}
                                            className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                                            aria-label="Contrast"
                                        />
                                        <span className="text-sm text-gray-400 w-8 text-center">{contrast}%</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="w-full max-w-md mb-6">
                            <h3 className="text-xl font-bold text-center mb-3">5. Add Custom Edits (Optional)</h3>
                            <textarea
                                value={customPrompt}
                                onChange={(e) => setCustomPrompt(e.target.value)}
                                placeholder="e.g., 'wearing a blue turtleneck sweater', 'a confident smile', 'add glasses'..."
                                className="w-full p-3 bg-gray-700 rounded-lg border-2 border-gray-600 focus:border-indigo-500 focus:ring-indigo-500 transition-colors resize-none"
                                rows={3}
                                aria-label="Custom edit instructions"
                            />
                        </div>
                    </>
                )}

                <div className="flex gap-4">
                    <button onClick={() => { setStep('background-select'); setSelfie(null); }} className="px-6 py-3 bg-gray-600 text-white font-semibold rounded-lg hover:bg-gray-500 transition-colors">Back</button>
                    {!selfie ? (
                         <button onClick={handleCapture} className="px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 transition-colors flex items-center gap-2">
                            <CameraIcon /> Capture
                        </button>
                    ) : (
                        <>
                            <button onClick={handleRetake} className="px-6 py-3 bg-yellow-500 text-white font-semibold rounded-lg hover:bg-yellow-400 transition-colors">Retake</button>
                            <button onClick={handleTransform} disabled={isLoading} className="px-6 py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-500 transition-colors disabled:bg-green-800 disabled:cursor-not-allowed flex items-center gap-2">
                                <SparklesIcon /> Transform
                            </button>
                        </>
                    )}
                </div>
            </div>
        )
    }

    if (step === 'generating') {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px]">
                <SpinnerIcon />
                <h2 className="text-2xl font-bold mt-6">Generating Your Photos...</h2>
                <p className="text-gray-400 mt-2">The AI is working its magic. This may take a moment.</p>
            </div>
        )
    }

    if (step === 'result') {
        return (
            <div className="flex flex-col items-center">
                 <h2 className="text-2xl font-bold text-center mb-2">Your Professional Photos</h2>
                 <p className="text-gray-400 mb-6 text-center">Select your favorite to download in high resolution.</p>
                 {error && <p className="text-red-400 mb-4">{error}</p>}
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                    {generatedImages.map((imgSrc, index) => (
                        <div key={index} onClick={() => setSelectedGeneratedImage(imgSrc)} className={`rounded-lg overflow-hidden cursor-pointer transition-all duration-300 shadow-lg ${selectedGeneratedImage === imgSrc ? 'ring-4 ring-indigo-500 scale-105' : 'ring-2 ring-transparent'}`}>
                            <img src={imgSrc} alt={`Generated option ${index + 1}`} className="w-full h-auto object-contain" />
                        </div>
                    ))}
                 </div>
                 <div className="flex gap-4">
                     <button onClick={resetFlow} className="px-6 py-3 bg-gray-600 text-white font-semibold rounded-lg hover:bg-gray-500 transition-colors">Start Over</button>
                    <button
                        onClick={handleDownload}
                        disabled={!selectedGeneratedImage}
                        className="px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <DownloadIcon /> Download
                    </button>
                 </div>
            </div>
        )
    }

    return null;
}

export default SelfieTransformer;