import { userTodoDb } from "./user-db";
import type { CreateTodoInput, TodoItem, UpdateTodoInput } from "./types";

export type { TodoItem } from "./types";

export async function listTodos(
	env: Env,
	userId: string,
	categoryId?: string,
): Promise<TodoItem[]> {
	return userTodoDb(env, userId).listTodos(
		categoryId ? { categoryId } : undefined,
	);
}

export async function getTodo(
	env: Env,
	userId: string,
	todoId: string,
): Promise<TodoItem> {
	return userTodoDb(env, userId).getTodo(todoId);
}

export async function listChildren(
	env: Env,
	userId: string,
	parentId: string,
): Promise<TodoItem[]> {
	return userTodoDb(env, userId).listChildren(parentId);
}

export async function createTodo(
	env: Env,
	userId: string,
	input: CreateTodoInput,
): Promise<TodoItem> {
	return userTodoDb(env, userId).createTodo(input);
}

export async function updateTodo(
	env: Env,
	userId: string,
	todoId: string,
	patch: UpdateTodoInput,
): Promise<TodoItem> {
	return userTodoDb(env, userId).updateTodo(todoId, patch);
}

export async function appendMarkdown(
	env: Env,
	userId: string,
	todoId: string,
	snippet: string,
): Promise<TodoItem> {
	return userTodoDb(env, userId).appendMarkdown(todoId, snippet);
}

export async function deleteTodo(
	env: Env,
	userId: string,
	todoId: string,
): Promise<void> {
	await userTodoDb(env, userId).deleteTodo(todoId);
}
