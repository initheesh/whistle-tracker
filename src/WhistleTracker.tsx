import React, { useState, useEffect, useRef } from "react";
import { Container, Typography, TextField, Button, Card, CardContent, Box, IconButton, AppBar, Toolbar, Slider } from "@mui/material";
import { PlayArrow, Stop, VolumeOff, VolumeUp } from "@mui/icons-material";

// Type definitions
interface AudioNodes {
  context: AudioContext | null;
  analyser: AnalyserNode | null;
  microphone: MediaStreamAudioSourceNode | null;
  processor: ScriptProcessorNode | null;
}

const PressureCookerWhistleCounter: React.FC = () => {
  const [isListening, setIsListening] = useState<boolean>(false);
  const [totalWhistles, setTotalWhistles] = useState<number>(3);
  const [currentWhistles, setCurrentWhistles] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [sensitivity, setSensitivity] = useState<number>(7);
  const [lastWhistleTime, setLastWhistleTime] = useState<number>(0);

  const audioNodes = useRef<AudioNodes>({
    context: null,
    analyser: null,
    microphone: null,
    processor: null,
  });

  const audioRef = useRef<HTMLAudioElement>(null);

  // Initialize audio context
  useEffect(() => {
    if (isListening) {
      try {
        // Create audio context
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        audioNodes.current.context = new AudioContext();
        audioNodes.current.analyser = audioNodes.current.context.createAnalyser();
        audioNodes.current.processor = audioNodes.current.context.createScriptProcessor(2048, 1, 1);

        // Set up analyser
        if (audioNodes.current.analyser) {
          audioNodes.current.analyser.smoothingTimeConstant = 0.8;
          audioNodes.current.analyser.fftSize = 1024;
        }

        // Connect nodes
        if (audioNodes.current.processor && audioNodes.current.analyser && audioNodes.current.context) {
          audioNodes.current.processor.connect(audioNodes.current.context.destination);
          audioNodes.current.analyser.connect(audioNodes.current.processor);
        }

        // Process audio
        if (audioNodes.current.processor) {
          audioNodes.current.processor.onaudioprocess = processAudio;
        }

        // Get microphone access
        navigator.mediaDevices
          .getUserMedia({ audio: true, video: false })
          .then((stream) => {
            if (audioNodes.current.context && audioNodes.current.analyser) {
              audioNodes.current.microphone = audioNodes.current.context.createMediaStreamSource(stream);
              audioNodes.current.microphone.connect(audioNodes.current.analyser);
            }
          })
          .catch((err) => {
            console.error("Error accessing microphone:", err);
            alert("Microphone access is needed for whistle detection. Please allow microphone access.");
            setIsListening(false);
          });
      } catch (e) {
        console.error("Error initializing audio:", e);
        alert("Your browser might not support all audio features needed for whistle detection.");
        setIsListening(false);
      }
    } else {
      // Clean up audio resources when stopping
      if (audioNodes.current.microphone) {
        audioNodes.current.microphone.disconnect();
      }
      if (audioNodes.current.processor) {
        audioNodes.current.processor.disconnect();
      }
      if (audioNodes.current.analyser) {
        audioNodes.current.analyser.disconnect();
      }
      if (audioNodes.current.context) {
        audioNodes.current.context.close();
      }

      // Reset audio nodes
      audioNodes.current = {
        context: null,
        analyser: null,
        microphone: null,
        processor: null,
      };
    }

    return () => {
      // Cleanup on unmount
      if (isListening && audioNodes.current.context) {
        audioNodes.current.context.close();
      }
    };
  }, [isListening]);

  // Process audio data to detect whistles
  const processAudio = (): void => {
    if (!audioNodes.current.analyser) return;

    const array = new Uint8Array(audioNodes.current.analyser.frequencyBinCount);
    audioNodes.current.analyser.getByteFrequencyData(array);

    // Calculate average volume
    let values = 0;
    for (let i = 0; i < array.length; i++) {
      values += array[i];
    }
    const average = values / array.length;

    // Check if volume exceeds threshold (adjusted by sensitivity)
    const threshold = sensitivity * 10;
    const currentTime = new Date().getTime();

    // Only count a whistle if it's been at least 2 seconds since the last one
    if (average > threshold && currentTime - lastWhistleTime > 2000) {
      setLastWhistleTime(currentTime);
      const newCount = currentWhistles + 1;
      setCurrentWhistles(newCount);

      // Play sound if enabled
      if (soundEnabled && audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch((e) => console.log("Audio play failed:", e));
      }

      // Check if target reached
      if (newCount >= totalWhistles) {
        setIsListening(false);
      }
    }
  };

  // Reset and start listening
  const startListening = (): void => {
    setCurrentWhistles(0);
    setLastWhistleTime(0);
    setIsListening(true);
  };

  // Stop listening
  const stopListening = (): void => {
    setIsListening(false);
  };

  // Handle whistle count change
  const handleWhistleCountChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const value = Math.max(1, Math.min(20, parseInt(e.target.value) || 1));
    setTotalWhistles(value);
  };

  // Handle sensitivity change
  const handleSensitivityChange = (_event: Event, newValue: number | number[]): void => {
    setSensitivity(newValue as number);
  };

  return (
    <Box sx={{ flexGrow: 1, pb: 8 }}>
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            Whistle Counter
          </Typography>
          <IconButton color="inherit" onClick={() => setSoundEnabled(!soundEnabled)}>
            {soundEnabled ? <VolumeUp /> : <VolumeOff />}
          </IconButton>
        </Toolbar>
      </AppBar>

      <Container maxWidth="sm" sx={{ mt: 4 }}>
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h5" gutterBottom align="center">
              Pressure Cooker Whistle Tracker
            </Typography>

            <Box sx={{ mb: 3 }}>
              <TextField fullWidth label="Total Whistles Needed" type="number" value={totalWhistles} onChange={handleWhistleCountChange} inputProps={{ min: 1, max: 20 }} disabled={isListening} sx={{ mb: 2 }} />

              <Typography gutterBottom>Sensitivity: {sensitivity}/10</Typography>
              <Slider value={sensitivity} onChange={handleSensitivityChange} min={1} max={10} disabled={isListening} sx={{ mb: 2 }} />
            </Box>

            {!isListening ? (
              <Button fullWidth variant="contained" color="primary" size="large" startIcon={<PlayArrow />} onClick={startListening} disabled={totalWhistles < 1}>
                Start Listening
              </Button>
            ) : (
              <Button fullWidth variant="contained" color="secondary" size="large" startIcon={<Stop />} onClick={stopListening}>
                Stop Listening
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom align="center">
              Current Status
            </Typography>

            <Box sx={{ textAlign: "center", my: 3 }}>
              <Typography variant="h2" color="primary">
                {currentWhistles}
              </Typography>
              <Typography variant="subtitle1" color="textSecondary">
                out of {totalWhistles} whistles
              </Typography>
            </Box>

            <Box
              sx={{
                height: 20,
                backgroundColor: "#f5f5f5",
                borderRadius: 10,
                overflow: "hidden",
                mb: 2,
              }}
            >
              <Box
                sx={{
                  height: "100%",
                  width: `${(currentWhistles / totalWhistles) * 100}%`,
                  backgroundColor: currentWhistles >= totalWhistles ? "success.main" : "primary.main",
                  transition: "width 0.3s ease-in-out",
                }}
              />
            </Box>

            <Typography variant="body2" align="center" color="textSecondary">
              {isListening ? "Listening for whistles..." : currentWhistles >= totalWhistles ? "Cooking complete! 🎉" : "Ready to start listening"}
            </Typography>
          </CardContent>
        </Card>

        {/* Hidden audio element for alerts */}
        <audio ref={audioRef} src="https://assets.mixkit.co/sfx/preview/mixkit-alarm-digital-clock-beep-989.mp3" />
      </Container>
    </Box>
  );
};

export default PressureCookerWhistleCounter;
