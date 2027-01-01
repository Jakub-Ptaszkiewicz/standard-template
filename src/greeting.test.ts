import {expect, test} from 'bun:test';
import {greeting} from './greeting.ts';

test('greets by name', () => {
  expect(greeting(' Ada ')).toBe('Hello, Ada!');
});

test('greets the world when the name is empty', () => {
  expect(greeting('')).toBe('Hello, world!');
});
