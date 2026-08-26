import { userTodoDb } from "./user-db";
import type { Category } from "./types";

export type { Category } from "./types";

export async function listCategories(
	env: Env,
	userId: string,
): Promise<Category[]> {
	return userTodoDb(env, userId).listCategories();
}

export async function createCategory(
	env: Env,
	userId: string,
	name: string,
): Promise<Category> {
	return userTodoDb(env, userId).createCategory(name);
}

export async function updateCategory(
	env: Env,
	userId: string,
	id: string,
	name: string,
): Promise<Category> {
	return userTodoDb(env, userId).updateCategory(id, name);
}

export async function deleteCategory(
	env: Env,
	userId: string,
	id: string,
): Promise<void> {
	await userTodoDb(env, userId).deleteCategory(id);
}
