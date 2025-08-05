// Initialize event listeners and periodic professor fetching on DOM load
document.addEventListener('DOMContentLoaded', () => {
    fetchProfessors();
    setInterval(fetchProfessors, 10000);
    setupStarRating();
    setupDifficultyBar();
    setupTagSelection();
    document.getElementById('review-form').addEventListener('submit', submitReview);
    document.getElementById('search').addEventListener('input', filterProfessors);
});

// Fetch professor data from the backend API and display it
async function fetchProfessors() {
    try {
        const response = await fetch('http://localhost:5000/api/professors');
        if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);
        const professors = await response.json();
        displayProfessors(professors);
    } catch (error) {
        console.error('Error fetching professors:', error);
        document.getElementById('professor-list').innerHTML = '<p>Error loading professors. Check server connection.</p>';
    }
}

// Render professor cards on the page using the provided data
function displayProfessors(professors) {
    const professorList = document.getElementById('professor-list');
    professorList.innerHTML = '';

    professors.forEach(prof => {
        const card = document.createElement('div');
        card.className = 'professor-card';
        card.innerHTML = `
            <h3>${prof.name}</h3>
            <p>Average Rating: ${prof.averageRating.toFixed(1)}</p>
            <p>Average Difficulty: ${prof.averageDifficulty.toFixed(1)}</p>
            <p>Tags: ${prof.tags.join(', ')}</p>
            <div class="reviews">
                <h4>Reviews:</h4>
                ${prof.reviews.map(review => `
                    <div class="review-block">
                        <p><strong>Rating:</strong> ${review.rating} | <strong>Difficulty:</strong> ${review.difficulty}</p>
                        <p><strong>Tags:</strong> ${review.tags.join(', ')}</p>
                        <p>${review.review}</p>
                        <button class="delete-btn" data-id="${review._id}">Delete</button>
                    </div>
                `).join('')}
            </div>
        `;
        professorList.appendChild(card);
    });

    document.querySelectorAll('.delete-btn').forEach(button => {
    button.addEventListener('click', async () => {
        const id = button.getAttribute('data-id');
        if (confirm('Are you sure you want to delete this review?')) {
            await deleteReview(id);
        }
    });
});
}

// Send a DELETE request to remove a review by ID
async function deleteReview(reviewId) {
    try {
        const response = await fetch(`http://localhost:5000/api/review/${reviewId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            alert('Review deleted successfully!');
            fetchProfessors(); // Refresh list
        } else {
            const errorText = await response.text();
            alert(`Failed to delete review: ${errorText}`);
        }
    } catch (error) {
        console.error('Error deleting review:', error);
        alert('Server error while deleting review.');
    }
}

// Filter professors based on search input
function filterProfessors() {
    fetchProfessors().then(professors => {
        const searchTerm = document.getElementById('search').value.toLowerCase();
        const filtered = professors.filter(prof => prof.name.toLowerCase().includes(searchTerm));
        displayProfessors(filtered);
    }).catch(error => {
        console.error('Error filtering professors:', error);
    });
}

// Setup star rating system
function setupStarRating() {
    const stars = document.querySelectorAll('.star-rating .star');
    const ratingInput = document.getElementById('rating');

    stars.forEach(star => {
        star.addEventListener('mouseover', () => {
            stars.forEach(s => s.classList.remove('selected'));
            star.classList.add('selected');
            let prev = star.previousElementSibling;
            while (prev && prev.classList.contains('star')) {
                prev.classList.add('selected');
                prev = prev.previousElementSibling;
            }
        });

        star.addEventListener('mouseout', () => {
            stars.forEach(s => s.classList.remove('selected'));
            const currentRating = parseInt(ratingInput.value || 0);
            if (currentRating > 0) {
                stars.forEach((s, index) => {
                    if (index < currentRating) s.classList.add('selected');
                });
            }
        });

        star.addEventListener('click', () => {
            const value = parseInt(star.getAttribute('data-value'));
            ratingInput.value = value;
            stars.forEach(s => s.classList.remove('selected'));
            star.classList.add('selected');
            let prev = star.previousElementSibling;
            while (prev && prev.classList.contains('star')) {
                prev.classList.add('selected');
                prev = prev.previousElementSibling;
            }
        });
    });
}

// Setup difficulty bar system
function setupDifficultyBar() {
    const bars = document.querySelectorAll('.difficulty-bar .bar');
    const difficultyInput = document.getElementById('difficulty');

    function updateBarSelection(value) {
        bars.forEach((bar, index) => {
            bar.classList.toggle('selected', index < value);
        });
    }

    bars.forEach(bar => {
        bar.addEventListener('mouseover', () => {
            const value = parseInt(bar.getAttribute('data-value'));
            updateBarSelection(value);
        });

        bar.addEventListener('mouseout', () => {
            const currentDifficulty = parseInt(difficultyInput.value || 0);
            updateBarSelection(currentDifficulty);
        });

        bar.addEventListener('click', () => {
            const value = parseInt(bar.getAttribute('data-value'));
            difficultyInput.value = value;
            updateBarSelection(value);
        });

        // Initialize with current value
        const currentDifficulty = parseInt(difficultyInput.value || 0);
        if (currentDifficulty > 0) {
            updateBarSelection(currentDifficulty);
        }
    });
}

// Setup tag selection (limit to 3)
function setupTagSelection() {
    const checkboxes = document.querySelectorAll('.tag-selection input[type="checkbox"]');
    checkboxes.forEach(checkbox => {
        checkbox.addEventListener('change', () => {
            const checkedCount = document.querySelectorAll('.tag-selection input:checked').length;
            if (checkedCount > 3) {
                checkbox.checked = false;
                alert('You can select up to 3 tags only.');
            }
            checkboxes.forEach(cb => {
                cb.disabled = checkedCount >= 3 && !cb.checked;
            });
        });
    });
}

// Submit a review
async function submitReview(event) {
    event.preventDefault();
    const selectedTags = Array.from(document.querySelectorAll('.tag-selection input:checked')).map(input => input.value);
    const formData = {
        professorName: document.getElementById('professor-name').value,
        rating: Number(document.getElementById('rating').value),
        difficulty: Number(document.getElementById('difficulty').value),
        tags: selectedTags,
        review: document.getElementById('review').value
    };

    try {
        const response = await fetch('http://localhost:5000/post', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });

        if (response.ok) {
            alert('Review submitted successfully!');
            document.getElementById('review-form').reset();
            document.querySelectorAll('.star-rating .star').forEach(s => s.classList.remove('selected'));
            document.querySelectorAll('.difficulty-bar .bar').forEach(b => b.classList.remove('selected'));
            document.querySelectorAll('.tag-selection input').forEach(cb => {
                cb.checked = false;
                cb.disabled = false;
            });
            fetchProfessors();
        } else {
            const errorText = await response.text();
            alert(`Error submitting review: ${errorText || 'Server error'}`);
        }
    } catch (error) {
        console.error('Error submitting review:', error);
        alert('Error submitting review. Check server connection.');
    }
}