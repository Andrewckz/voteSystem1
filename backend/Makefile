.PHONY: run build clean proto

# Generate protobuf files
proto:
	protoc --go_out=. --go_opt=paths=source_relative \
		--go-grpc_out=. --go-grpc_opt=paths=source_relative \
		proto/vote.proto

# Run the application
run:
	go run main.go

# Build the application
build:
	go build -o bin/votesystem main.go

# Clean build artifacts
clean:
	rm -rf bin/

# Install dependencies
deps:
	go mod tidy
	go mod download

# Run tests
test:
	go test ./...

# Run with hot reload (requires air)
dev:
	air
