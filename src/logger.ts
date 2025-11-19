import * as vscode from 'vscode';

const logChannel = vscode.window.createOutputChannel('extension-debug');

export const log = (...items: any): undefined => {
	let text = '';
	for (const item of items) {
		text +=
			typeof item === 'object' ? JSON.stringify(item, null, 2) : `${item}`;
		text += '\n';
	}
	logChannel.append(text);
	logChannel.show();
};

export const logError = (err: any): undefined => {
	vscode.window.showErrorMessage(`${err.message}: ${err.cause.message}`);
};
