import React, { useState } from 'react';

function ScriptCard({ script }) {
  const [showModal, setShowModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(script.code);
      setCopied(true);
      
      // Increment copy count
      await fetch(`/api/scripts/${script.id}/copy`, {
        method: 'POST',
      });
      
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  const likeCount = script.likes ? script.likes.length : 0;
  const commentCount = script.comments ? script.comments.length : 0;

  return (
    <>
      <div className="script-card fade-in">
        <div className="position-relative">
          <img
            src={script.image || '/logo.jpg'}
            alt={script.title}
            className="script-card-image"
            onError={(e) => {
              e.target.src = '/logo.jpg';
            }}
          />
          <span className="copy-count-badge badge bg-secondary">
            <i className="bi bi-clipboard"></i> {script.copyCount || 0}
          </span>
          <button
            className="btn btn-sm btn-primary copy-btn"
            onClick={handleCopy}
            title="Copy script"
          >
            <i className={`bi ${copied ? 'bi-check-lg' : 'bi-clipboard'}`}></i>
          </button>
        </div>
        <div className="script-card-body">
          <h3 className="script-card-title">{script.title}</h3>
          <p className="script-card-description">{script.description}</p>
          
          {script.categories && script.categories.length > 0 && (
            <div className="script-card-categories">
              {script.categories.map((category, index) => (
                <span key={index} className="script-card-category">
                  {category}
                </span>
              ))}
            </div>
          )}
          
          <div className="script-card-meta">
            <span>
              <i className="bi bi-person"></i> {script.createdByUsername || 'Unknown'}
            </span>
            <div className="script-card-stats">
              <span className="stat-item">
                <i className="bi bi-heart-fill text-danger"></i> {likeCount}
              </span>
              <span className="stat-item">
                <i className="bi bi-chat-left-text text-primary"></i> {commentCount}
              </span>
            </div>
          </div>
          
          <div className="script-card-actions">
            <button
              className="btn btn-sm btn-outline-light"
              onClick={() => setShowModal(true)}
            >
              <i className="bi bi-eye"></i> View Code
            </button>
            <a
              href={`/script/${script.id}`}
              className="btn btn-sm btn-outline-info"
            >
              <i className="bi bi-chat-dots"></i> Details & Comments
            </a>
          </div>
        </div>
      </div>

      {/* Script Modal */}
      {showModal && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
          onClick={() => setShowModal(false)}
        >
          <div
            className="modal-dialog modal-lg modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">{script.title}</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowModal(false)}
                ></button>
              </div>
              <div className="modal-body">
                <p className="text-muted">{script.description}</p>
                <pre
                  className="bg-dark p-3 rounded"
                  style={{
                    maxHeight: '400px',
                    overflow: 'auto',
                    color: '#c9d1d9',
                  }}
                >
                  <code>{script.code}</code>
                </pre>
              </div>
              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Close
                </button>
                <button className="btn btn-primary" onClick={handleCopy}>
                  <i className={`bi ${copied ? 'bi-check-lg' : 'bi-clipboard'}`}></i>{' '}
                  {copied ? 'Copied!' : 'Copy to Clipboard'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default ScriptCard;
