---
name: testing
description: Create and execute comprehensive test suites including unit tests, integration tests, and end-to-end tests. Use when writing tests, improving test coverage, or setting up testing infrastructure.
---

## Testing strategy

1. **Unit tests**: Test individual functions and components in isolation
2. **Integration tests**: Test how components work together
3. **E2E tests**: Test complete user workflows
4. **Edge cases**: Test boundary conditions, null values, empty inputs
5. **Error cases**: Test error handling and failure scenarios

## Test structure

Follow the Arrange-Act-Assert pattern:
- **Arrange**: Set up test data and conditions
- **Act**: Execute the code being tested
- **Assert**: Verify the expected outcome

## What to test

- Happy path: Normal, expected usage
- Edge cases: Boundary values, empty inputs, maximum values
- Error cases: Invalid inputs, network failures, timeouts
- State changes: Verify state updates correctly
- Side effects: Check external calls, file operations, database changes

## Test quality

Good tests are:
- **Independent**: Don't rely on other tests or execution order
- **Repeatable**: Produce the same result every time
- **Fast**: Run quickly to encourage frequent execution
- **Clear**: Easy to understand what's being tested
- **Focused**: Test one thing at a time

## Coverage goals

- Aim for 80%+ code coverage
- Prioritize critical paths and business logic
- Don't sacrifice quality for coverage percentage
- Use coverage reports to find untested code
