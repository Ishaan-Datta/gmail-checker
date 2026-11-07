[private]
default:
    @just --list --unsorted

dev:
    bun run dev

build:
    bun run build

test:
    bun run test

lint: build
    bun run lint:firefox

zip:
    bun run zip:firefox
