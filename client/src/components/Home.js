import React, { useState, useEffect, useCallback } from 'react';
import ScriptCard from './ScriptCard';
import CategoryFilter from './CategoryFilter';

function Home({ user }) {
  const [scripts, setScripts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchScripts = useCallback(async () => {
    setLoading(true);
    try {
      let url = '/api/scripts';
      const params = [];
      
      if (selectedCategory) {
        params.push(`category=${selectedCategory}`);
      }
      if (searchQuery) {
        params.push(`search=${searchQuery}`);
      }
      
      if (params.length > 0) {
        url += '?' + params.join('&');
      }

      const response = await fetch(url);
      const data = await response.json();
      setScripts(data);
    } catch (error) {
      console.error('Error fetching scripts:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, searchQuery]);

  const fetchCategories = useCallback(async () => {
    try {
      const response = await fetch('/api/categories');
      const data = await response.json();
      setCategories(data.categories);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  }, []);

  useEffect(() => {
    fetchScripts();
    fetchCategories();
  }, [fetchScripts, fetchCategories]);

  useEffect(() => {
    fetchScripts();
  }, [fetchScripts]);

  return (
    <div className="container">
      <div className="hero-section">
        <h1>
          <i className="bi bi-code-slash"></i> RMODZ Script Hub
        </h1>
        <p>Your ultimate collection of Roblox scripts</p>
        {user && (
          <p className="mt-2">
            Welcome, <strong>{user.username}</strong>!
          </p>
        )}
      </div>

      <div className="row mt-4">
        <div className="col-md-8">
          <div className="input-group mb-3">
            <span className="input-group-text bg-dark border-secondary text-light">
              <i className="bi bi-search"></i>
            </span>
            <input
              type="text"
              className="form-control bg-dark text-light border-secondary"
              placeholder="Search scripts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
        <div className="col-md-4">
          {scripts.length > 0 && (
            <div className="text-end mb-3">
              <span className="text-muted">{scripts.length} script(s) found</span>
            </div>
          )}
        </div>
      </div>

      <CategoryFilter
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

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
        <div className="scripts-grid">
          {scripts.map((script) => (
            <ScriptCard key={script.id} script={script} />
          ))}
        </div>
      )}
    </div>
  );
}

export default Home;
