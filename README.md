# Vote System

A modern voting system built with Go + ConnectRPC backend and Next.js frontend.

## Architecture

- **Backend**: Go + Echo + ConnectRPC
- **Frontend**: Next.js + TypeScript + Tailwind CSS + Zustand
- **Data Storage**: In-memory (for development)

## Project Structure

```
voteSystem1/
├── backend/                 # Go backend
│   ├── api/                # API handlers
│   ├── models/             # Data models
│   ├── repositories/       # Data access layer
│   ├── services/           # Business logic
│   ├── proto/              # Protocol buffer definitions
│   ├── go.mod
│   └── main.go
├── frontend/               # Next.js frontend
│   ├── src/
│   │   ├── app/           # Next.js app directory
│   │   ├── components/    # React components
│   │   └── stores/        # Zustand stores
│   ├── package.json
│   └── next.config.js
└── README.md
```

## Features

- ✅ Create votes with multiple options
- ✅ Submit votes with real-time results
- ✅ Vote expiration handling
- ✅ Responsive UI with Tailwind CSS
- ✅ Type-safe API with ConnectRPC
- ✅ State management with Zustand

## Getting Started

### Prerequisites

- Go 1.21+
- Node.js 18+
- npm or yarn

### Backend Setup

```bash
cd backend
go mod tidy
go run main.go
```

The backend will start on `http://localhost:8080`

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The frontend will start on `http://localhost:3000`

## API Endpoints

- `GET /` - Health check
- `POST /connect/votesystem.v1.VoteService/CreateVote` - Create a new vote
- `POST /connect/votesystem.v1.VoteService/GetVotes` - Get all votes
- `POST /connect/votesystem.v1.VoteService/GetVote` - Get a specific vote
- `POST /connect/votesystem.v1.VoteService/SubmitVote` - Submit a vote
- `POST /connect/votesystem.v1.VoteService/GetVoteResults` - Get vote results

## Development

This project follows a layered architecture:

1. **API Layer** (`api/`) - Handles HTTP requests and ConnectRPC
2. **Service Layer** (`services/`) - Contains business logic
3. **Repository Layer** (`repositories/`) - Data access abstraction
4. **Model Layer** (`models/`) - Data structures

## Next Steps

- [ ] Implement actual ConnectRPC integration
- [ ] Add database persistence
- [ ] Add authentication
- [ ] Add real-time updates
- [ ] Add unit tests
- [ ] Add Docker configuration
