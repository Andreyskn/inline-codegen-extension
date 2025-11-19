import { exec } from 'child_process';
import path from 'path';
import { promisify } from 'util';
import * as vscode from 'vscode';
import { CodeLensProvider } from './codeLensProvider';
import { log } from './logger';

// TODO: generate using a function name from the same file
// TODO: group names (find, execute by group name using command palette and explorer view)
// TODO: execute by group name using command line
// TODO: configure script files extensions
// TODO: configure scripts directory (include, exclude)
// TODO: error handling

// TODO: support region syntax for different languages

const execAsync = promisify(exec);

export function activate(context: vscode.ExtensionContext) {
	context.subscriptions.push(
		vscode.languages.registerCodeLensProvider('*', new CodeLensProvider())
	);

	context.subscriptions.push(
		vscode.commands.registerCommand(
			'inline-codegen.selectScript',
			async (document: vscode.TextDocument, position: vscode.Position) => {
				const root = vscode.workspace.getWorkspaceFolder(document.uri);
				if (!root) {
					vscode.window.showErrorMessage('No open workspace found');
					return;
				}
				const files = await vscode.workspace.findFiles(
					'**/*.{ts}',
					'{**/node_modules/**}'
				);

				const items = files.map(
					(file): vscode.QuickPickItem => ({
						label: path.basename(file.path),
						description: path.relative(root.uri.path, file.path),
					})
				);

				const selected = await vscode.window.showQuickPick(items, {
					placeHolder: 'Select a file (start typing to filter)',
				});
				if (!selected) {
					return;
				}

				const edit = new vscode.WorkspaceEdit();
				edit.insert(document.uri, position, ` ${selected.description!}`);
				await vscode.workspace.applyEdit(edit);
				await document.save();
			}
		)
	);

	context.subscriptions.push(
		vscode.commands.registerCommand(
			'inline-codegen.generate',
			async (
				document: vscode.TextDocument,
				range: vscode.Range,
				scriptPath: string
			) => {
				try {
					const root = vscode.workspace.getWorkspaceFolder(document.uri);
					if (!root) {
						vscode.window.showErrorMessage('No open workspace found');
						return;
					}

					const { stdout } = await execAsync(
						path.join(root.uri.path, scriptPath)
					);

					const edit = new vscode.WorkspaceEdit();
					edit.replace(
						document.uri,
						range,
						stdout + (stdout.at(-1) === '\n' ? '' : '\n')
					);
					await vscode.workspace.applyEdit(edit);
					await document.save();
				} catch (error) {
					if (error && typeof error === 'object' && 'stderr' in error) {
						log(error.stderr);
					} else {
						vscode.window.showErrorMessage(`Error executing script: ${error}`);
					}
				}
			}
		)
	);

	context.subscriptions.push(
		vscode.commands.registerCommand(
			'inline-codegen.addEndregion',
			async (document: vscode.TextDocument, position: vscode.Position) => {
				const edit = new vscode.WorkspaceEdit();
				edit.insert(document.uri, position, '//#endregion\n');
				await vscode.workspace.applyEdit(edit);
				await document.save();
			}
		)
	);
}

export function deactivate() {}
