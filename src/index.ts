import { createRouter, route } from "./lib/router";
import { welcomeRoute } from "./routes/welcome";
import {
	googleCallbackRoute,
	googleLoginRoute,
} from "./routes/auth/google";
import { logoutRoute } from "./routes/auth/logout";
import { todosPageRoute } from "./routes/todos/page";
import { todoDetailPageRoute } from "./routes/todos/detail";
import {
	createTodoApiRoute,
	deleteTodoApiRoute,
	getTodoApiRoute,
	listTodosApiRoute,
	updateTodoApiRoute,
} from "./routes/todos/api";
import { uploadTodoFileRoute } from "./routes/todos/files";
import {
	createCategoryApiRoute,
	deleteCategoryApiRoute,
	listCategoriesApiRoute,
	updateCategoryApiRoute,
} from "./routes/categories/api";
import {
	ackReminderRoute,
	listPendingRemindersRoute,
} from "./routes/reminders/api";
import { sweepReminders } from "./lib/reminders";

export { UserTodoDB } from "./durable-objects/user-todo-db";

const handle = createRouter([
	route("GET", "/", welcomeRoute),
	route("GET", "/auth/google", googleLoginRoute),
	route("GET", "/auth/google/callback", googleCallbackRoute),
	route("POST", "/auth/logout", logoutRoute),
	route("GET", "/todos", todosPageRoute),
	route("GET", "/todos/:id", todoDetailPageRoute),
	route("GET", "/api/categories", listCategoriesApiRoute),
	route("POST", "/api/categories", createCategoryApiRoute),
	route("PATCH", "/api/categories/:id", updateCategoryApiRoute),
	route("DELETE", "/api/categories/:id", deleteCategoryApiRoute),
	route("GET", "/api/todos", listTodosApiRoute),
	route("POST", "/api/todos", createTodoApiRoute),
	route("GET", "/api/todos/:id", getTodoApiRoute),
	route("PATCH", "/api/todos/:id", updateTodoApiRoute),
	route("DELETE", "/api/todos/:id", deleteTodoApiRoute),
	route("POST", "/api/todos/:id/files", uploadTodoFileRoute),
	route("GET", "/api/reminders/pending", listPendingRemindersRoute),
	route("POST", "/api/reminders/:id/ack", ackReminderRoute),
]);

export default {
	async fetch(request, env, ctx): Promise<Response> {
		return handle(request, env, ctx);
	},
	async scheduled(_controller, env, ctx): Promise<void> {
		ctx.waitUntil(sweepReminders(env));
	},
} satisfies ExportedHandler<Env>;
