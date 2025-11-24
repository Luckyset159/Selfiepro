
import React, { useState, useEffect, useRef } from 'react';
import { Chat } from '@google/genai';
import { createChat, textToSpeech } from '../services/geminiService';
import { ChatMessage } from '../types';
import SpinnerIcon from './icons/SpinnerIcon';
import SpeakerIcon from './icons/SpeakerIcon';
import { decode, decodeAudioData } from '../utils/audioUtils';

const ChatBot: React.FC = () => {
    const [chat, setChat] = useState<Chat | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [userInput, setUserInput] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [isSpeaking, setIsSpeaking] = useState<string | null>(null);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    
    useEffect(() => {
        setChat(createChat());
    }, []);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isLoading]);

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!userInput.trim() || !chat) return;

        const userMessage: ChatMessage = { role: 'user', parts: [{ text: userInput }] };
        setMessages(prev => [...prev, userMessage]);
        setUserInput('');
        setIsLoading(true);
        setError(null);
        
        try {
            // Fix: chat.sendMessage expects an object with a `message` property.
            const result = await chat.sendMessage({ message: userInput });
            const modelMessage: ChatMessage = { role: 'model', parts: [{ text: result.text }] };
            setMessages(prev => [...prev, modelMessage]);
        } catch (err) {
            console.error(err);
            setError("Sorry, I couldn't get a response. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleTTS = async (text: string, messageIndex: number) => {
        if (isSpeaking === `${messageIndex}-${text.slice(0, 10)}`) return;
        setIsSpeaking(`${messageIndex}-${text.slice(0, 10)}`);
        
        try {
            const audioB64 = await textToSpeech(text);
            if (!audioContextRef.current) {
                 audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            }
            const audioContext = audioContextRef.current;
            const audioBytes = decode(audioB64);
            const audioBuffer = await decodeAudioData(audioBytes, audioContext, 24000, 1);
            
            const source = audioContext.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioContext.destination);
            source.start();
            source.onended = () => {
                setIsSpeaking(null);
            };
        } catch (err) {
            console.error("TTS Error:", err);
            setError("Could not play audio.");
            setIsSpeaking(null);
        }
    };

    return (
        <div className="flex flex-col h-[60vh]">
            <h2 className="text-2xl font-bold text-center mb-4">AI Chat Assistant</h2>
            <div className="flex-1 overflow-y-auto bg-gray-900 rounded-lg p-4 space-y-4">
                {messages.map((msg, index) => (
                    <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-xs md:max-w-md lg:max-w-lg p-3 rounded-lg ${msg.role === 'user' ? 'bg-indigo-600' : 'bg-gray-700'}`}>
                            <p className="whitespace-pre-wrap">{msg.parts[0].text}</p>
                            {msg.role === 'model' && (
                                <button
                                  onClick={() => handleTTS(msg.parts[0].text, index)}
                                  className="mt-2 text-indigo-300 hover:text-indigo-200 transition-colors disabled:text-gray-500"
                                  disabled={isSpeaking !== null}
                                  aria-label="Play audio"
                                >
                                  {isSpeaking === `${index}-${msg.parts[0].text.slice(0, 10)}` ? (
                                    <SpinnerIcon />
                                  ) : (
                                    <SpeakerIcon />
                                  )}
                                </button>
                            )}
                        </div>
                    </div>
                ))}
                 {isLoading && (
                    <div className="flex justify-start">
                        <div className="bg-gray-700 p-3 rounded-lg flex items-center gap-2">
                           <SpinnerIcon />
                           <span className="text-gray-400 italic">AI is thinking...</span>
                        </div>
                    </div>
                )}
                {error && <p className="text-red-400 text-center">{error}</p>}
                <div ref={messagesEndRef} />
            </div>
            <form onSubmit={handleSendMessage} className="mt-4 flex gap-2">
                <input
                    type="text"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    placeholder="Ask me anything..."
                    className="flex-1 p-3 bg-gray-700 rounded-lg border-2 border-gray-600 focus:border-indigo-500 focus:ring-indigo-500 transition-colors"
                />
                <button type="submit" disabled={isLoading || !userInput} className="px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-500 transition-colors disabled:bg-indigo-800 disabled:cursor-not-allowed">
                    Send
                </button>
            </form>
        </div>
    );
};

export default ChatBot;