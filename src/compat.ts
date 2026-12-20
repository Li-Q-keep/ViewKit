/** 部分移动 WebView 没有 Object.hasOwn。只做局部兼容，不更改全局对象。 */
export function hasOwnKey(object: object, key: PropertyKey) {
	return Object.prototype.hasOwnProperty.call(object, key);
}
/** 草稿和 frontmatter 都是可序列化数据。 */
export function cloneViewData<T>(data: T): T {
	return typeof structuredClone === 'function'
		? structuredClone(data)
		: (JSON.parse(JSON.stringify(data)) as T);
}
