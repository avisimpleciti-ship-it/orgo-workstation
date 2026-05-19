import React from 'react';
import './TitleBar.css';

export default function TitleBar() {
  const handleMinimize = () => {
    window.electronAPI?.minimizeWindow?.();
  };

  const handleMaximize = () => {
    window.electronAPI?.maximizeWindow?.();
  };

  const handleClose = () => {
    window.electronAPI?.closeWindow?.();
  };

  return (
    <div className="title-bar">
      <div className="title-bar-controls">
        <button className="control-btn minimize" onClick={handleMinimize} title="Minimize">
          −
        </button>
        <button className="control-btn maximize" onClick={handleMaximize} title="Maximize">
          □
        </button>
        <button className="control-btn close" onClick={handleClose} title="Close">
          ✕
        </button>
      </div>
    </div>
  );
}
