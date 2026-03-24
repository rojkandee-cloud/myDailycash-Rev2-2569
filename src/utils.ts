/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { format } from 'date-fns';
import { th } from 'date-fns/locale';
import { GoogleGenAI, Modality } from "@google/genai";

let aiInstance: any = null;

const getAiInstance = () => {
  if (!aiInstance && process.env.GEMINI_API_KEY) {
    aiInstance = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return aiInstance;
};

export const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount).replace('฿', '฿ ');
};

export const formatThaiDate = (timestamp: number | Date) => {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Bangkok'
  }).format(date);
};

export const getThaiYear = (date: Date) => {
  return date.getFullYear() + 543;
};

let currentAudio: HTMLAudioElement | null = null;

export const speak = async (text: string) => {
  // Stop any ongoing audio
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.src = '';
    } catch (e) {
      // Ignore pause errors
    }
    currentAudio = null;
  }

  // Try Gemini TTS first for "News Anchor" quality
  const ai = getAiInstance();
  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: `พูดด้วยน้ำเสียงผู้หญิงที่ชัดเจน เป็นมืออาชีพ และมีความมั่นใจเหมือนนักข่าวสาวทีวีช่อง 3: ${text}` }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' }, // Kore is very stable
            },
          },
        },
      });

      const part = response.candidates?.[0]?.content?.parts?.[0];
      const base64Audio = part?.inlineData?.data;
      const responseMimeType = part?.inlineData?.mimeType;
      
      if (base64Audio) {
        const byteCharacters = atob(base64Audio);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        
        let audioBlob: Blob;
        
        // If it's raw PCM (often the case with Gemini TTS if not specified), wrap it in a WAV header
        if (!responseMimeType || responseMimeType.includes('pcm') || responseMimeType.includes('l16')) {
          const samples = new Int16Array(byteArray.buffer);
          const wavHeader = new ArrayBuffer(44);
          const view = new DataView(wavHeader);
          
          const writeString = (v: DataView, offset: number, s: string) => {
            for (let i = 0; i < s.length; i++) v.setUint8(offset + i, s.charCodeAt(i));
          };
          
          writeString(view, 0, 'RIFF');
          view.setUint32(4, 36 + samples.length * 2, true);
          writeString(view, 8, 'WAVE');
          writeString(view, 12, 'fmt ');
          view.setUint32(16, 16, true);
          view.setUint16(20, 1, true); // PCM
          view.setUint16(22, 1, true); // Mono
          view.setUint32(24, 24000, true); // Sample Rate
          view.setUint32(28, 24000 * 2, true); // Byte Rate
          view.setUint16(32, 2, true); // Block Align
          view.setUint16(34, 16, true); // Bits per sample
          writeString(view, 36, 'data');
          view.setUint32(40, samples.length * 2, true);
          
          audioBlob = new Blob([wavHeader, samples], { type: 'audio/wav' });
        } else {
          audioBlob = new Blob([byteArray], { type: responseMimeType });
        }
        
        const url = URL.createObjectURL(audioBlob);
        
        const audio = new Audio();
        audio.src = url;
        currentAudio = audio;
        
        audio.onended = () => {
          URL.revokeObjectURL(url);
          if (currentAudio === audio) currentAudio = null;
        };
        
        audio.onerror = (e) => {
          console.error('Audio playback error event:', e);
          URL.revokeObjectURL(url);
          if (currentAudio === audio) currentAudio = null;
          fallbackSpeak(text);
        };

        try {
          await audio.play();
          return;
        } catch (playError) {
          console.error('Audio play() failed:', playError);
          URL.revokeObjectURL(url);
          if (currentAudio === audio) currentAudio = null;
          // Fallback to browser TTS
        }
      }
    } catch (error: any) {
      // If it's a quota error (429), log a warning instead of a full error
      if (error?.message?.includes('429') || error?.status === 'RESOURCE_EXHAUSTED') {
        console.warn('Gemini TTS quota exceeded, falling back to browser TTS.');
      } else {
        console.error('Gemini TTS API call failed:', error);
      }
    }
  }

  // Fallback to Browser TTS
  fallbackSpeak(text);
};

const fallbackSpeak = (text: string) => {
  if ('speechSynthesis' in window) {
    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'th-TH';
    
    const voices = window.speechSynthesis.getVoices();
    const preferredVoices = ['Narisa', 'Kanya', 'Female', 'Google', 'Microsoft Premwadee', 'Microsoft Pattara'];
    
    let selectedVoice = voices.find(v => v.lang === 'th-TH' && preferredVoices.some(p => v.name.includes(p)));
    
    if (!selectedVoice) {
      selectedVoice = voices.find(v => v.lang === 'th-TH' && (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('girl')));
    }
    
    if (!selectedVoice) {
      selectedVoice = voices.find(v => v.lang === 'th-TH');
    }

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }

    utterance.rate = 1.05; 
    utterance.pitch = 1.15; 
    utterance.volume = 1.0;

    window.speechSynthesis.speak(utterance);
  }
};

export const resizeImage = (base64Str: string, maxWidth = 800, maxHeight = 800): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxWidth) {
          height *= maxWidth / width;
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width *= maxHeight / height;
          height = maxHeight;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.7)); // Quality 0.7
    };
  });
};
