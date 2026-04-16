import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import CommentSection from './CommentSection';

function ScriptDetail({ user }) {
  const { id } = useParams();
  const [script, setScript] = useState(null);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [copied, setCopied] = useState(false);

  const fetchScript = useCallback(async () => {
    try {
      const response = await fetch(`/api/scripts/${id}`);
      const data = await response.json();
      setScript(data);
      setLikeCount(data.likes ? data.likes.length : 0);
    } catch (error) {
      console.error('Error fetching script:', error);
    } finally {
      setLoading(false);
    }
  }, [id]);

  const fetchLikeStatus = useCallback(async () => {
    if (!user) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/scripts/${id}/likes`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const data = await response.json();
      setLiked(data.liked);
      setLikeCount(data.likeCount);
    } catch (error) {
      console.error('Error fetching likes:', error);
    }
  }, [id, user]);

  useEffect(() => {
    fetchScript();
    fetchLikeStatus();
  }, [fetchScript, fetchLikeStatus]);

  const handleLike = async () => {
    if (!user) {
      alert('Please login to like scripts');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/scripts/${id}/like`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const data = await response.json();
      setLiked(data.liked);
      setLikeCount(data.likeCount);
    } catch (error) {
      console.error('Error liking script:', error);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(script.code);
      setCopied(true);
      
      await fetch(`/api/scripts/${id}/copy`, {
        method: 'POST',
      });
      
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  if (!script) {
    return (
      <div className="container">
        <div className="text-center py-5">
          <i className="bi bi-exclamation-triangle" style={{ fontSize: '3rem', color: '#484f58' }}></i>
          <h2 className="mt-3 text-muted">Script not found</h2>
          <a href="/" className="btn btn-primary mt-3">
            <i className="bi bi-house"></i> Back to Home
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="script-detail fade-in">
        <div className="script-detail-header">
          <div className="script-detail-header-top">
            <a href="/" className="btn btn-outline-light btn-sm back-btn">
              <i className="bi bi-arrow-left"></i> Back
            </a>
            <h1>{script.title}</h1>
          </div>
          <p className="text-muted">{script.description}</p>
          
          <div className="script-detail-meta">
            <span>
              <i className="bi bi-person"></i> {script.createdByUsername || 'Unknown'}
            </span>
            <span>
              <i className="bi bi-clipboard"></i> {script.copyCount || 0} copies
            </span>
            <span className={`like-button ${liked ? 'liked' : ''}`} onClick={handleLike}>
              <i className={`bi ${liked ? 'bi-heart-fill' : 'bi-heart'}`}></i>
              <span>{likeCount} {likeCount === 1 ? 'like' : 'likes'}</span>
            </span>
          </div>

          {script.categories && script.categories.length > 0 && (
            <div className="script-detail-categories">
              {script.categories.map((category, index) => (
                <span key={index} className="script-card-category">
                  {category}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="script-code-container">
          <div className="script-code-header">
            <h3>
              <i className="bi bi-code-slash"></i> Script Code
            </h3>
            <button className={`btn btn-sm ${copied ? 'btn-success' : 'btn-primary'}`} onClick={handleCopy}>
              <i className={`bi ${copied ? 'bi-check-lg' : 'bi-clipboard'}`}></i>{' '}
              {copied ? 'Copied!' : 'Copy to Clipboard'}
            </button>
          </div>
          <pre className="script-code">
            <code>{script.code}</code>
          </pre>
        </div>

        <CommentSection scriptId={script.id} user={user} />
      </div>
    </div>
  );
}

export default ScriptDetail;
