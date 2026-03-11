---
name: code-review
description: Review code for quality, security vulnerabilities, performance issues, and best practices. Use when reviewing pull requests, analyzing code quality, or preparing code for review.
---

## Review checklist

When reviewing code:

1. **Security**: Check for vulnerabilities, injection risks, exposed secrets, authentication issues
2. **Logic**: Verify edge cases, error handling, and failure modes are covered
3. **Performance**: Identify bottlenecks, inefficient algorithms, memory leaks
4. **Testing**: Confirm appropriate test coverage for new code
5. **Maintainability**: Ensure clear naming, proper documentation, and adherence to conventions

## Common issues to flag

- Hardcoded credentials, API keys, or sensitive data
- Missing input validation or sanitization
- Unhandled promise rejections or exceptions
- SQL injection or XSS vulnerabilities
- Race conditions or concurrency issues
- Console.log or debug statements in production code
- Overly complex functions that should be refactored
- Missing error messages or unclear error handling

## Code quality standards

- Functions should be focused and do one thing well
- Variable and function names should be descriptive
- Magic numbers should be replaced with named constants
- Comments should explain "why", not "what"
- Dependencies should be up-to-date and necessary
