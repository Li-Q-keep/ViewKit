import { hasOwnKey } from './compat';
/** 组件只认识这组标准字段。右侧为未指定映射时使用的 Bases 属性 ID。 */
export const fieldDefaults = {
	title: 'note.title',
	description: 'note.description',
	status: 'note.status',
	icon: 'note.icon',
	color: 'note.color',
	cover: 'note.cover',
	category: 'note.category',
	link: 'file.path',
};
export type Field = keyof typeof fieldDefaults;
export const fields = Object.keys(fieldDefaults) as Field[];
export type FieldMap = Record<Field, string>;

export function isField(key: string): key is Field {
	return hasOwnKey(fieldDefaults, key);
}
