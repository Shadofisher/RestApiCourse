'use strict';
// Seed data for the Bookshelf Practice API.
// ISBNs are synthetic (training data only) so they never collide with real ones.

const raw = [
  ['Nineteen Eighty-Four', 'George Orwell', 1949, 'classic', true],
  ['Brave New World', 'Aldous Huxley', 1932, 'classic', true],
  ['Dune', 'Frank Herbert', 1965, 'sci-fi', true],
  ['Foundation', 'Isaac Asimov', 1951, 'sci-fi', false],
  ['I, Robot', 'Isaac Asimov', 1950, 'sci-fi', true],
  ['The Left Hand of Darkness', 'Ursula K. Le Guin', 1969, 'sci-fi', true],
  ['A Wizard of Earthsea', 'Ursula K. Le Guin', 1968, 'fantasy', true],
  ['The Dispossessed', 'Ursula K. Le Guin', 1974, 'sci-fi', false],
  ['The Hobbit', 'J.R.R. Tolkien', 1937, 'fantasy', true],
  ['The Fellowship of the Ring', 'J.R.R. Tolkien', 1954, 'fantasy', true],
  ['Neuromancer', 'William Gibson', 1984, 'sci-fi', true],
  ['Frankenstein', 'Mary Shelley', 1818, 'horror', true],
  ['Dracula', 'Bram Stoker', 1897, 'horror', false],
  ['The Hound of the Baskervilles', 'Arthur Conan Doyle', 1902, 'mystery', true],
  ['Murder on the Orient Express', 'Agatha Christie', 1934, 'mystery', true],
  ['And Then There Were None', 'Agatha Christie', 1939, 'mystery', true],
  ['Pride and Prejudice', 'Jane Austen', 1813, 'classic', true],
  ['Moby-Dick', 'Herman Melville', 1851, 'classic', false],
  ['The Great Gatsby', 'F. Scott Fitzgerald', 1925, 'classic', true],
  ['A Brief History of Time', 'Stephen Hawking', 1988, 'non-fiction', true],
  ['Sapiens', 'Yuval Noah Harari', 2011, 'non-fiction', true],
  ['The Pragmatic Programmer', 'Andrew Hunt & David Thomas', 1999, 'non-fiction', true],
  ['Fahrenheit 451', 'Ray Bradbury', 1953, 'sci-fi', true],
  ['The Shining', 'Stephen King', 1977, 'horror', true],
];

const books = raw.map(([title, author, year, genre, available], i) => ({
  id: i + 1,
  title,
  author,
  year,
  genre,
  isbn: `978-0-0000-${String(i + 1).padStart(4, '0')}-0`,
  available,
}));

const reviews = [
  { id: 1, bookId: 3, rating: 5, comment: 'The spice must flow.', author: 'reader' },
  { id: 2, bookId: 3, rating: 4, comment: 'Dense but rewarding.', author: 'editor' },
  { id: 3, bookId: 9, rating: 5, comment: 'A perfect adventure.', author: 'reader' },
  { id: 4, bookId: 11, rating: 3, comment: 'Coined "cyberspace", hard to follow.', author: 'admin' },
];

module.exports = { books, reviews };
