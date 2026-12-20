import { Plugin } from 'obsidian';
import { registerCollection } from './bases';
import { registerHosts } from './hosts';

export default class ViewKit extends Plugin {
	onload() {
		registerCollection(this);
		registerHosts(this);
	}
}
