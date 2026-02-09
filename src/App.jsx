import { useState, useEffect, useRef } from 'react';
import opentype from 'opentype.js';

const FONTS = {
  'OTR Grotesk': { url: '/fonts/OTRGrotesk-Regular.otf', type: 'sans' },
  'DM Sans': { url: 'https://cdn.jsdelivr.net/fontsource/fonts/dm-sans@latest/latin-400-normal.ttf', type: 'sans' },
  'Inter': { url: 'https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-400-normal.ttf', type: 'sans' },
  'Work Sans': { url: 'https://cdn.jsdelivr.net/fontsource/fonts/work-sans@latest/latin-400-normal.ttf', type: 'sans' },
  'Source Sans 3': { url: 'https://cdn.jsdelivr.net/fontsource/fonts/source-sans-3@latest/latin-400-normal.ttf', type: 'sans' },
  'Roboto': { url: 'https://cdn.jsdelivr.net/fontsource/fonts/roboto@latest/latin-400-normal.ttf', type: 'sans' },
  'Times New Roman': { url: '/fonts/Times New Roman.ttf', type: 'serif' },
  'Playfair Display': { url: 'https://cdn.jsdelivr.net/fontsource/fonts/playfair-display@latest/latin-400-normal.ttf', type: 'serif' },
  'EB Garamond': { url: 'https://cdn.jsdelivr.net/fontsource/fonts/eb-garamond@latest/latin-400-normal.ttf', type: 'serif' },
  'Libre Baskerville': { url: 'https://cdn.jsdelivr.net/fontsource/fonts/libre-baskerville@latest/latin-400-normal.ttf', type: 'serif' },
  'Crimson Text': { url: 'https://cdn.jsdelivr.net/fontsource/fonts/crimson-text@latest/latin-400-normal.ttf', type: 'serif' },
  'Lora': { url: 'https://cdn.jsdelivr.net/fontsource/fonts/lora@latest/latin-400-normal.ttf', type: 'serif' },
};

const SANS_FONTS = Object.entries(FONTS).filter(([_, v]) => v.type === 'sans').map(([k]) => k);
const SERIF_FONTS = Object.entries(FONTS).filter(([_, v]) => v.type === 'serif').map(([k]) => k);

const getContrastColor = (hexColor) => {
  const r = parseInt(hexColor.slice(1, 3), 16);
  const g = parseInt(hexColor.slice(3, 5), 16);
  const b = parseInt(hexColor.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? '#000000' : '#ffffff';
};

function App() {
  const [fontA, setFontA] = useState(null);
  const [fontB, setFontB] = useState(null);
  const [fontAName, setFontAName] = useState('DM Sans');
  const [fontBName, setFontBName] = useState('Playfair Display');
  const [text, setText] = useState('Making\nTypography\nSpeak');
  const [swapMode, setSwapMode] = useState('alternate');
  const [loading, setLoading] = useState(false);
  const [windowSize, setWindowSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [showControls, setShowControls] = useState(false);
  const [cursorVisible, setCursorVisible] = useState(true);
  const [cursorPosition, setCursorPosition] = useState({ x: 0, y: 0 });
  
  const [fontSize, setFontSize] = useState(80);
  const [tracking, setTracking] = useState(0);
  const [lineHeightRatio, setLineHeightRatio] = useState(1.05);
  const [textColor, setTextColor] = useState('#ffffff');
  const [bgColor, setBgColor] = useState('#000000');
  
  const uiColor = getContrastColor(bgColor);
  
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setCursorVisible(v => !v);
    }, 530);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setWindowSize({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const loadFont = async (url) => {
    return new Promise((resolve, reject) => {
      opentype.load(url, (err, font) => {
        if (err) reject(err);
        else resolve(font);
      });
    });
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [fA, fB] = await Promise.all([
          loadFont(FONTS[fontAName].url),
          loadFont(FONTS[fontBName].url),
        ]);
        setFontA(fA);
        setFontB(fB);
      } catch (err) {
        console.error('Font load error:', err);
      }
      setLoading(false);
    };
    load();
  }, [fontAName, fontBName]);

  const splitIntoContours = (commands) => {
    const contours = [];
    let current = [];
    for (const cmd of commands) {
      current.push(cmd);
      if (cmd.type === 'Z') {
        contours.push(current);
        current = [];
      }
    }
    if (current.length > 0) contours.push(current);
    return contours;
  };

  useEffect(() => {
    if (!fontA || !fontB || !canvasRef.current || !containerRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const container = containerRef.current;
    const containerWidth = container.offsetWidth;
    const containerHeight = container.offsetHeight;
    
    const isMobile = windowSize.width < 768;
    const padding = isMobile ? 24 : 80;
    const maxContentWidth = isMobile ? containerWidth - padding * 2 : Math.min(900, containerWidth - padding * 2);

    const trackingFactor = tracking / 1000;
    const lineHeight = fontSize * lineHeightRatio;

    const paragraphs = text.split('\n');
    const lines = [];
    
    for (const paragraph of paragraphs) {
      if (paragraph === '') {
        lines.push('');
        continue;
      }
      const words = paragraph.split(' ');
      let currentLine = '';
      
      for (const word of words) {
        const testLine = currentLine ? currentLine + ' ' + word : word;
        const baseWidth = fontA.getAdvanceWidth(testLine, fontSize);
        const trackingWidth = testLine.length * fontSize * trackingFactor;
        
        if (baseWidth + trackingWidth > maxContentWidth && currentLine) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) lines.push(currentLine);
    }

    canvas.width = containerWidth;
    canvas.height = containerHeight;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const scale = fontSize / fontA.unitsPerEm;
    const totalTextHeight = lines.length * lineHeight;
    const startY = (canvas.height - totalTextHeight) / 2 + fontSize * 0.8;

    let lastCursorX = canvas.width / 2;
    let lastCursorY = startY;
    let globalWordIdx = 0;

    lines.forEach((line, lineIndex) => {
      const baselineY = startY + lineIndex * lineHeight;
      
      if (line === '') {
        lastCursorX = canvas.width / 2;
        lastCursorY = baselineY;
        return;
      }

      const baseLineWidth = fontA.getAdvanceWidth(line, fontSize);
      const trackingWidth = line.length * fontSize * trackingFactor;
      const startX = (canvas.width - baseLineWidth - trackingWidth) / 2;
      let currentX = startX;

      const wordsInLine = line.split(' ');

      for (let wordIdx = 0; wordIdx < wordsInLine.length; wordIdx++) {
        const word = wordsInLine[wordIdx];
        
        if (wordIdx > 0) {
          const spaceGlyph = fontA.charToGlyph(' ');
          currentX += spaceGlyph.advanceWidth * scale + fontSize * trackingFactor;
        }

        for (let i = 0; i < word.length; i++) {
          const char = word[i];
          const glyphA = fontA.charToGlyph(char);
          const glyphB = fontB.charToGlyph(char);
          const charAdvance = glyphA.advanceWidth * scale + fontSize * trackingFactor;
          
          const pathA = glyphA.getPath(currentX, baselineY, fontSize);
          const pathB = glyphB.getPath(currentX, baselineY, fontSize);
          
          const contoursA = splitIntoContours(pathA.commands);
          const contoursB = splitIntoContours(pathB.commands);

          ctx.beginPath();
          const maxContours = Math.max(contoursA.length, contoursB.length);
          
          for (let j = 0; j < maxContours; j++) {
            let useB = false;
            
            switch (swapMode) {
              case 'alternate': useB = j % 2 === 1; break;
              case 'outer': useB = j > 0; break;
              case 'inner': useB = j === 0; break;
              case 'random': useB = Math.random() > 0.5; break;
              case 'wordAlt':
                const pattern = (globalWordIdx + wordIdx) % 3;
                useB = pattern === 0 ? j % 2 === 1 : pattern === 1 ? j > 0 : j === 0;
                break;
            }

            const contour = useB ? (contoursB[j] || contoursA[j]) : (contoursA[j] || contoursB[j]);
            if (!contour) continue;

            for (const cmd of contour) {
              switch (cmd.type) {
                case 'M': ctx.moveTo(cmd.x, cmd.y); break;
                case 'L': ctx.lineTo(cmd.x, cmd.y); break;
                case 'C': ctx.bezierCurveTo(cmd.x1, cmd.y1, cmd.x2, cmd.y2, cmd.x, cmd.y); break;
                case 'Q': ctx.quadraticCurveTo(cmd.x1, cmd.y1, cmd.x, cmd.y); break;
                case 'Z': ctx.closePath(); break;
              }
            }
          }
          
          ctx.fillStyle = textColor;
          ctx.fill('evenodd');
          currentX += charAdvance;
        }
      }

      globalWordIdx += wordsInLine.length;
      lastCursorX = currentX;
      lastCursorY = baselineY;
    });

    setCursorPosition({ x: lastCursorX, y: lastCursorY });
  }, [fontA, fontB, text, swapMode, windowSize, fontSize, tracking, lineHeightRatio, textColor, bgColor]);

  const isMobile = windowSize.width < 768;

  const selectStyle = {
    padding: '4px 6px',
    fontSize: 10,
    fontFamily: 'monospace',
    backgroundColor: 'transparent',
    border: 'none',
    borderBottom: `1px solid ${uiColor}33`,
    color: uiColor,
    opacity: 0.7,
    cursor: 'pointer',
    outline: 'none',
  };

  const sliderStyle = {
    width: 50,
    accentColor: uiColor,
    filter: uiColor === '#000000' ? 'none' : 'invert(1)',
  };

  return (
    <div style={{
      height: '100vh',
      width: '100vw',
      backgroundColor: bgColor,
      fontFamily: 'system-ui, sans-serif',
      overflow: 'hidden',
      position: 'relative',
    }}>
      <style>{`
        input[type="range"] {
          -webkit-appearance: none;
          background: transparent;
          height: 16px;
        }
        input[type="range"]::-webkit-slider-runnable-track {
          height: 1px;
          background: ${uiColor}44;
        }
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: ${uiColor};
          margin-top: -5px;
          cursor: pointer;
        }
        input[type="range"]::-moz-range-track {
          height: 1px;
          background: ${uiColor}44;
        }
        input[type="range"]::-moz-range-thumb {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: ${uiColor};
          border: none;
          cursor: pointer;
        }
      `}</style>

      <div 
        ref={containerRef}
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {loading ? (
          <div style={{ fontSize: 12, opacity: 0.5, color: uiColor }}>Loading...</div>
        ) : (
          <>
            <canvas ref={canvasRef} style={{ display: 'block' }} />
            <div
              style={{
    position: 'absolute',
    left: cursorPosition.x,
    top: cursorPosition.y - fontSize * 0.72,
    width: 1.5,
    height: fontSize * 0.72,
    backgroundColor: textColor,
    opacity: cursorVisible ? 1 : 0,
    pointerEvents: 'none',
  }}
            />
          </>
        )}
      </div>

      <button
        onClick={() => setShowControls(!showControls)}
        style={{
          position: 'absolute',
          bottom: 16,
          right: 16,
          padding: '6px 10px',
          fontSize: 10,
          fontFamily: 'monospace',
          backgroundColor: 'transparent',
          border: `1px solid ${uiColor}22`,
          color: uiColor,
          cursor: 'pointer',
          opacity: 0.4,
          zIndex: 10,
        }}
      >
        {showControls ? '×' : 'Edit'}
      </button>

      {showControls && (
        <div style={{
          position: 'absolute',
          bottom: 16,
          left: 16,
          right: 60,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          zIndex: 10,
        }}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Text..."
            rows={2}
            style={{
              padding: '6px 0',
              fontSize: 12,
              fontFamily: 'inherit',
              backgroundColor: 'transparent',
              border: 'none',
              borderBottom: `1px solid ${uiColor}33`,
              color: uiColor,
              outline: 'none',
              resize: 'none',
              lineHeight: 1.4,
            }}
          />

          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: isMobile ? 8 : 16,
            alignItems: 'center',
          }}>
            <select value={fontAName} onChange={(e) => setFontAName(e.target.value)} style={selectStyle}>
              {SANS_FONTS.map(name => <option key={name} value={name}>{name}</option>)}
            </select>

            <select value={fontBName} onChange={(e) => setFontBName(e.target.value)} style={selectStyle}>
              {SERIF_FONTS.map(name => <option key={name} value={name}>{name}</option>)}
            </select>

            <select value={swapMode} onChange={(e) => setSwapMode(e.target.value)} style={selectStyle}>
              <option value="alternate">Contour</option>
              <option value="outer">Outer</option>
              <option value="inner">Inner</option>
              <option value="wordAlt">Word</option>
              <option value="random">Random</option>
            </select>

            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontSize: 9, opacity: 0.4, color: uiColor, minWidth: 16 }}>{fontSize}</span>
              <input type="range" min="20" max="200" step="5" value={fontSize}
                onChange={(e) => setFontSize(parseInt(e.target.value))}
                style={{ width: 50 }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontSize: 9, opacity: 0.4, color: uiColor, minWidth: 16 }}>{tracking}</span>
              <input type="range" min="-50" max="200" step="5" value={tracking}
                onChange={(e) => setTracking(parseInt(e.target.value))}
                style={{ width: 50 }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontSize: 9, opacity: 0.4, color: uiColor, minWidth: 16 }}>{lineHeightRatio.toFixed(1)}</span>
              <input type="range" min="0.8" max="1.5" step="0.05" value={lineHeightRatio}
                onChange={(e) => setLineHeightRatio(parseFloat(e.target.value))}
                style={{ width: 50 }}
              />
            </div>

            <input
              type="color"
              value={textColor}
              onChange={(e) => setTextColor(e.target.value)}
              title="Text color"
              style={{
                width: 18,
                height: 18,
                padding: 0,
                border: `1px solid ${uiColor}33`,
                cursor: 'pointer',
                backgroundColor: 'transparent',
              }}
            />

            <input
              type="color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              title="Background color"
              style={{
                width: 18,
                height: 18,
                padding: 0,
                border: `1px solid ${uiColor}33`,
                cursor: 'pointer',
                backgroundColor: 'transparent',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;