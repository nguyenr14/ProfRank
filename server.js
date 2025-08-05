const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const port = 5000;

const app = express();
app.use(express.static(__dirname));
app.use(express.urlencoded({ extended: true }));
app.use(express.json()); 

mongoose.connect('mongodb://127.0.0.1:27017/professors', { useNewUrlParser: true, useUnifiedTopology: true });
const db = mongoose.connection;
db.once('open', () => {
    console.log("MongoDB connection successful");
});

// Review Schema
const ReviewSchema = new mongoose.Schema({
    professor: { type: mongoose.Schema.Types.ObjectId, ref: 'Professor', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    difficulty: { type: Number, required: true, min: 1, max: 5 },
    tags: { type: [String], default: [] },
    review: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
});

// Professor Schema
const ProfessorSchema = new mongoose.Schema({
    name: { type: String, required: true, unique: true },
    reviews: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Review' }],
    averageRating: { type: Number, default: 0 },
    averageDifficulty: { type: Number, default: 0 },
    tags: { type: [String], default: [] }
});

const Professor = mongoose.model('Professor', ProfessorSchema);
const Review = mongoose.model('Review', ReviewSchema);

// Serve index.html
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Fetch all professors
// READ: fetches professors with populate('reviews')
app.get('/api/professors', async (req, res) => {
    try {
        const professors = await Professor.find().populate('reviews');
        res.json(professors);
    } catch (error) {
        console.error('Error fetching professors:', error);
        res.status(500).send('Server error');
    }
});

// DELETE a review by ID
// DELETE: deletes review and updates the professors stats
app.delete('/api/review/:id', async (req, res) => {
    const reviewId = req.params.id;

    try {
        const review = await Review.findById(reviewId);
        if (!review) return res.status(404).send('Review not found');

        // Remove review reference from professor
        const professor = await Professor.findById(review.professor);
        if (professor) {
            professor.reviews = professor.reviews.filter(rid => rid.toString() !== reviewId);
            const remainingReviews = await Review.find({ professor: professor._id, _id: { $ne: reviewId } });
            professor.averageRating = remainingReviews.length
                ? remainingReviews.reduce((sum, r) => sum + r.rating, 0) / remainingReviews.length
                : 0;
            professor.averageDifficulty = remainingReviews.length
                ? remainingReviews.reduce((sum, r) => sum + r.difficulty, 0) / remainingReviews.length
                : 0;
            professor.tags = [...new Set(remainingReviews.flatMap(r => r.tags))];
            await professor.save();
        }

        // Delete review
        await Review.findByIdAndDelete(reviewId);

        res.send('Review deleted successfully');
    } catch (error) {
        console.error('Error deleting review:', error);
        res.status(500).send('Server error');
    }
});

// Handle review submission
// CREATE: post to create reviews and update professor data
app.post('/post', async (req, res) => {
    const { professorName, rating, difficulty, tags, review } = req.body;

    try {
        // Find or create professor
        let professor = await Professor.findOne({ name: professorName });
        if (!professor) {
            professor = new Professor({ name: professorName });
        }

        // Create review
        const newReview = new Review({
            professor: professor._id,
            rating,
            difficulty,
            tags,
            review
        });
        await newReview.save();

        // Update professor's reviews and averages
        professor.reviews.push(newReview._id);
        professor.tags = [...new Set([...professor.tags, ...tags])]; // Merge unique tags
        const reviews = await Review.find({ professor: professor._id });
        professor.averageRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
        professor.averageDifficulty = reviews.reduce((sum, r) => sum + r.difficulty, 0) / reviews.length;
        await professor.save();

        res.send("Review submitted successfully");
    } catch (error) {
        console.error('Error saving review:', error);
        res.status(500).send('Error saving review');
    }
});

app.listen(port, () => {
    console.log(`Server started on port ${port}`);
});