import { BUS } from '../core/bus.js';
import { WS_CLIENT } from '../core/ws.js';

let recognition = null;
let isListening = false;

export function initVoice() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    console.warn('Web Speech API not available');
    document.getElementById('hud-voice').textContent = 'VOICE UNAVAILABLE';
    document.getElementById('hud-voice').className = 'offline';
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = navigator.language || 'en-US';

  recognition.onresult = (event) => {
    const last = event.results[event.results.length - 1];
    if (last && last[0]) {
      const text = last[0].transcript.trim();
      console.log('Voice:', text);

      const voiceHud = document.getElementById('hud-voice');
      if (voiceHud) voiceHud.textContent = 'HEARD: ' + text.substring(0, 30);

      // Send to backend for AI processing
      WS_CLIENT.send({ type: 'voice:text', text: text });

      // Also try to send via REST
      fetch('/api/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text })
      }).then(r => r.json()).then(data => {
        if (data.say) {
          BUS.emit('toast:show', { text: 'AI: ' + data.say });
        }
        if (data.commands) {
          data.commands.forEach(cmd => BUS.emit('command:execute', cmd));
        }
      }).catch(() => {});

      // Restart listening
      if (isListening) {
        try { recognition.start(); } catch(e) {}
      }
    }
  };

  recognition.onerror = (e) => {
    console.warn('Speech error:', e.error);
    if (e.error === 'not-allowed') {
      isListening = false;
      const voiceHud = document.getElementById('hud-voice');
      if (voiceHud) {
        voiceHud.textContent = 'MIC BLOCKED';
        voiceHud.className = 'offline';
      }
    }
  };

  recognition.onend = () => {
    if (isListening) {
      setTimeout(() => {
        try { recognition.start(); } catch(e) {}
      }, 100);
    }
  };

  BUS.on('voice:toggle', () => {
    setVoiceActive(!isListening);
  });
}

function setVoiceActive(active) {
  isListening = active;
  const voiceHud = document.getElementById('hud-voice');
  if (!recognition) return;

  if (active) {
    try {
      recognition.start();
      if (voiceHud) {
        voiceHud.textContent = 'LISTENING...';
        voiceHud.className = 'online';
      }
    } catch(e) {}
  } else {
    try {
      recognition.stop();
    } catch(e) {}
    if (voiceHud) {
      voiceHud.textContent = 'VOICE OFFLINE';
      voiceHud.className = 'offline';
    }
  }
}
