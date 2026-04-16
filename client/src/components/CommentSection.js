import React, { useState, useEffect, useCallback } from 'react';

function CommentSection({ scriptId, user }) {
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchComments = useCallback(async () => {
    try {
      const response = await fetch(`/api/scripts/${scriptId}/comments`);
      const data = await response.json();
      setComments(data.comments || []);
    } catch (err) {
      console.error('Error fetching comments:', err);
    }
  }, [scriptId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!newComment.trim()) {
      setError('Comment cannot be empty');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/scripts/${scriptId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ text: newComment }),
      });

      const data = await response.json();

      if (response.ok) {
        setComments([data, ...comments]);
        setNewComment('');
      } else {
        setError(data.error || 'Failed to add comment');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (commentId) => {
    if (!window.confirm('Are you sure you want to delete this comment?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/scripts/${scriptId}/comments/${commentId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        setComments(comments.filter(c => c.id !== commentId));
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to delete comment');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;

    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;

    return date.toLocaleDateString();
  };

  return (
    <div className="comment-section">
      <h3>
        <i className="bi bi-chat-left-text"></i> Comments ({comments.length})
      </h3>

      {error && <div className="alert alert-danger">{error}</div>}

      {user ? (
        <form onSubmit={handleSubmit} className="comment-form">
          <div className="form-group">
            <textarea
              className="form-control"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Write a comment..."
              maxLength="500"
              rows="3"
            />
          </div>
          <div className="comment-form-footer">
            <small className="text-muted">{newComment.length}/500 characters</small>
            <button
              type="submit"
              className="btn btn-sm btn-primary"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner-border spinner-border-sm" role="status"></span>
                  {' '}Posting...
                </>
              ) : (
                <>
                  <i className="bi bi-send"></i> Post Comment
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        <div className="alert alert-info">
          <i className="bi bi-info-circle"></i> Please login to comment
        </div>
      )}

      <div className="comments-list">
        {comments.length === 0 ? (
          <p className="text-muted text-center py-3">
            No comments yet. Be the first to comment!
          </p>
        ) : (
          comments.map((comment) => (
            <div key={comment.id} className="comment-item fade-in">
              <div className="comment-header">
                <div className="comment-user">
                  <i className="bi bi-person-circle"></i>
                  <span className="comment-username">{comment.username}</span>
                  <span className="comment-time">{formatDate(comment.createdAt)}</span>
                </div>
                {user && (user.role === 'admin' || user.id === comment.userId) && (
                  <button
                    className="btn btn-sm btn-danger delete-comment-btn"
                    onClick={() => handleDelete(comment.id)}
                  >
                    <i className="bi bi-trash"></i>
                  </button>
                )}
              </div>
              <p className="comment-text">{comment.text}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default CommentSection;
