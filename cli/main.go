package main

import (
	"github.com/Caripson/QReady/internal/client"
	"os"
)

func main() { os.Exit(client.Run(os.Args[1:])) }
