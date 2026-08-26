import type { UserTodoDB } from "../durable-objects/user-todo-db";

export function userTodoDb(env: Env, userId: string): DurableObjectStub<UserTodoDB> {
	return env.USER_TODO_DB.getByName(userId);
}
