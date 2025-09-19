@echo off
echo Installing ConnectRPC protoc plugin...
go install connectrpc.com/connect/cmd/protoc-gen-connect-go@latest

echo Installing protoc-gen-go...
go install google.golang.org/protobuf/cmd/protoc-gen-go@latest

echo Generating protobuf Go code...
rem Generate into package per go_package option
rem - go messages -> votesystem/backend/proto/votev1
rem - connect stubs -> votesystem/backend/proto/votev1connect
protoc --go_out=. --go_opt=Mproto/vote.proto=votesystem/backend/proto/votev1 --connect-go_out=. --connect-go_opt=Mproto/vote.proto=votesystem/backend/proto/votev1connect proto/vote.proto

echo Done!
