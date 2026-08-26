export type Category = {
	id: string;
	name: string;
	slug: string;
	isSystem: boolean;
	position: number;
};

export type TodoItem = {
	id: string;
	parentId: string | null;
	categoryId: string;
	title: string;
	contentMd: string;
	startAt: string | null;
	endAt: string | null;
	completedAt: string | null;
	completionNote: string | null;
	createdAt: string;
	updatedAt: string;
};

export type ReminderKind = "day_before" | "due_day";

export type Reminder = {
	id: string;
	todoId: string;
	todoTitle: string;
	kind: ReminderKind;
	fireDate: string;
	emailSentAt: string | null;
	popupAckedAt: string | null;
};

export type CreateTodoInput = {
	title: string;
	categoryId?: string;
	parentId?: string | null;
	contentMd?: string;
	startAt?: string | null;
	endAt?: string | null;
};

export type UpdateTodoInput = {
	title?: string;
	categoryId?: string;
	contentMd?: string;
	startAt?: string | null;
	endAt?: string | null;
	completed?: boolean;
	completionNote?: string;
};

export type UserAccount = {
	id: string;
	name: string;
	email: string;
	refreshTokenCipher: string;
	createdAt: string;
	updatedAt: string;
};
