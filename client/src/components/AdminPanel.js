import React, { useState, useEffect } from 'react';

function AdminPanel({ user }) {
  const [scripts, setScripts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingScript, setEditingScript] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    code: '',
    image: '',
    categories: [],
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const allCategories = [
    'Auto Farm',
    'ESP',
    'GUI',
    'Exploit',
    'Script Hub',
    'Teleport',
    'Kill Aura',
    'Speed Hack',
    'Fly Hack',
    'Admin Command',
    'Misc',
  ];

  useEffect(() => {
    fetchScripts();
  }, []);

  const fetchScripts = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/scripts');
      const data = await response.json();
      setScripts(data);
    } catch (error) {
      console.error('Error fetching scripts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const handleCategoryChange = (category) => {
    const categories = formData.categories.includes(category)
      ? formData.categories.filter((c) => c !== category)
      : [...formData.categories, category];
    
    setFormData({
      ...formData,
      categories,
    });
  };

  const handleCreate = () => {
    setEditingScript(null);
    setFormData({
      title: '',
      description: '',
      code: '',
      image: '',
      categories: [],
    });
    setError('');
    setShowModal(true);
  };

  const handleEdit = (script) => {
    setEditingScript(script);
    setFormData({
      title: script.title,
      description: script.description,
      code: script.code,
      image: script.image || '',
      categories: script.categories || [],
    });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const url = editingScript
        ? `/api/scripts/${editingScript.id}`
        : '/api/scripts';
      
      const method = editingScript ? 'PUT' : 'POST';
      const token = localStorage.getItem('token');

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess(editingScript ? 'Script updated successfully' : 'Script created successfully');
        setShowModal(false);
        fetchScripts();
      } else {
        setError(data.error || 'Operation failed');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    }
  };

  const handleDelete = async (scriptId) => {
    if (!window.confirm('Are you sure you want to delete this script?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/scripts/${scriptId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        setSuccess('Script deleted successfully');
        fetchScripts();
      } else {
        const data = await response.json();
        setError(data.error || 'Delete failed');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    }
  };

  return (
    <div className="container">
      <div className="admin-panel fade-in">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h2>
            <i className="bi bi-gear"></i> Admin Panel
          </h2>
          <button className="btn btn-primary" onClick={handleCreate}>
            <i className="bi bi-plus-lg"></i> Add Script
          </button>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        {loading ? (
          <div className="loading-spinner">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        ) : scripts.length === 0 ? (
          <div className="text-center py-5">
            <i className="bi bi-inbox" style={{ fontSize: '3rem', color: '#484f58' }}></i>
            <p className="mt-3 text-muted">No scripts found</p>
          </div>
        ) : (
          <div className="admin-script-list">
            {scripts.map((script) => (
              <div key={script.id} className="admin-script-item fade-in">
                <div>
                  <h5 className="mb-1">{script.title}</h5>
                  <p className="text-muted mb-1">{script.description}</p>
                  <small className="text-muted">
                    <i className="bi bi-clipboard"></i> {script.copyCount || 0} copies
                    {script.categories && script.categories.length > 0 && (
                      <>
                        {' | '}
                        {script.categories.join(', ')}
                      </>
                    )}
                  </small>
                </div>
                <div>
                  <button
                    className="btn btn-sm btn-outline-light me-2"
                    onClick={() => handleEdit(script)}
                  >
                    <i className="bi bi-pencil"></i> Edit
                  </button>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => handleDelete(script.id)}
                  >
                    <i className="bi bi-trash"></i> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Script Form Modal */}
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
                <h5 className="modal-title">
                  {editingScript ? 'Edit Script' : 'Create Script'}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowModal(false)}
                ></button>
              </div>
              <div className="modal-body">
                <form onSubmit={handleSubmit}>
                  <div className="form-group mb-3">
                    <label htmlFor="title">Title</label>
                    <input
                      type="text"
                      className="form-control"
                      id="title"
                      name="title"
                      value={formData.title}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                  <div className="form-group mb-3">
                    <label htmlFor="description">Description</label>
                    <textarea
                      className="form-control"
                      id="description"
                      name="description"
                      value={formData.description}
                      onChange={handleInputChange}
                      required
                      rows="3"
                    />
                  </div>
                  <div className="form-group mb-3">
                    <label htmlFor="code">Script Code</label>
                    <textarea
                      className="form-control"
                      id="code"
                      name="code"
                      value={formData.code}
                      onChange={handleInputChange}
                      required
                      rows="10"
                      style={{ fontFamily: 'monospace' }}
                    />
                  </div>
                  <div className="form-group mb-3">
                    <label htmlFor="image">Image URL (optional)</label>
                    <input
                      type="text"
                      className="form-control"
                      id="image"
                      name="image"
                      value={formData.image}
                      onChange={handleInputChange}
                      placeholder="/logo.jpg or https://..."
                    />
                  </div>
                  <div className="form-group mb-3">
                    <label>Categories</label>
                    <div>
                      {allCategories.map((category, index) => (
                        <span
                          key={index}
                          className={`badge category-badge ${formData.categories.includes(category) ? 'bg-primary active' : 'bg-secondary'}`}
                          onClick={() => handleCategoryChange(category)}
                        >
                          {category}
                        </span>
                      ))}
                    </div>
                  </div>
                </form>
              </div>
              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button className="btn btn-primary" onClick={handleSubmit}>
                  {editingScript ? 'Update' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPanel;
