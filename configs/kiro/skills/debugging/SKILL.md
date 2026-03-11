---
name: debugging
description: Identify and fix bugs through systematic analysis of errors, stack traces, and code behavior. Use when troubleshooting errors, investigating crashes, or fixing unexpected behavior.
---

## Debugging workflow

1. **Reproduce**: Confirm the bug is reproducible and understand the steps
2. **Isolate**: Narrow down the problem to specific code sections
3. **Analyze**: Examine error messages, stack traces, and logs
4. **Hypothesize**: Form theories about the root cause
5. **Test**: Verify the fix resolves the issue without breaking other functionality

## Common debugging techniques

- Add strategic console.log or debugger statements
- Use browser DevTools or IDE debuggers with breakpoints
- Check network requests and responses
- Verify environment variables and configuration
- Test with different inputs, including edge cases
- Review recent changes that might have introduced the bug

## Error analysis

When analyzing errors:
- Read the full error message and stack trace
- Identify the exact line where the error occurs
- Check variable values at the point of failure
- Look for null/undefined values, type mismatches, or scope issues
- Verify async operations are properly awaited

## Prevention

After fixing:
- Add tests to prevent regression
- Document the issue and solution
- Consider if similar bugs exist elsewhere
- Update error handling to catch similar issues
