import React from 'react';
import Header from './components/Header';
import SelfieTransformer from './components/SelfieTransformer';

const App: React.FC = () => {
  return (
    <div className="bg-gray-900 text-white min-h-screen font-sans">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Header />
        <main className="mt-8 bg-gray-800 rounded-xl shadow-2xl p-4 sm:p-8">
          <SelfieTransformer />
        </main>
      </div>
      <footer className="text-center py-4 text-gray-500 text-sm">
        <p>Powered by Gemini AI</p>
      </footer>
    </div>
  );
};

export default App;
