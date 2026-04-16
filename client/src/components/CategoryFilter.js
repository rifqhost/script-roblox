import React from 'react';

function CategoryFilter({ categories, selectedCategory, onSelectCategory }) {
  return (
    <div id="category-filter-container" className="mb-4">
      <h5>
        <i className="bi bi-funnel"></i> Filter by Category
      </h5>
      <div>
        <span
          className={`badge category-badge ${selectedCategory === '' ? 'bg-primary active' : 'bg-secondary'}`}
          onClick={() => onSelectCategory('')}
        >
          All
        </span>
        {categories.map((category, index) => (
          <span
            key={index}
            className={`badge category-badge ${selectedCategory === category ? 'bg-primary active' : 'bg-secondary'}`}
            onClick={() => onSelectCategory(category)}
          >
            {category}
          </span>
        ))}
      </div>
    </div>
  );
}

export default CategoryFilter;
