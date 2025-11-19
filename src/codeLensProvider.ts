import * as vscode from 'vscode';

type CodeLensMeta = {
	document: vscode.TextDocument;
};

export class CodeLensProvider implements vscode.CodeLensProvider {
	private codeLensesMeta = new WeakMap<vscode.CodeLens, CodeLensMeta>();

	private _onDidChangeCodeLenses: vscode.EventEmitter<void> =
		new vscode.EventEmitter<void>();

	public readonly onDidChangeCodeLenses: vscode.Event<void> =
		this._onDidChangeCodeLenses.event;

	constructor() {
		vscode.workspace.onDidChangeConfiguration((_) => {
			this._onDidChangeCodeLenses.fire();
		});
	}

	public provideCodeLenses(
		document: vscode.TextDocument,
		_token: vscode.CancellationToken
	): vscode.CodeLens[] | Thenable<vscode.CodeLens[]> {
		const codeLenses: vscode.CodeLens[] = [];
		const text = document.getText();
		const regex = /\/\/\s*#region codegen ?.*$/gm;

		for (const match of text.matchAll(regex)) {
			const line = document.lineAt(document.positionAt(match.index).line);
			const indexOf = line.text.indexOf(match[0]);
			const position = new vscode.Position(line.lineNumber, indexOf);
			const range = document.getWordRangeAtPosition(position, regex);

			if (range) {
				const codeLens = new vscode.CodeLens(range);
				codeLenses.push(codeLens);
				this.codeLensesMeta.set(codeLens, { document });
			}
		}

		return codeLenses;
	}

	public resolveCodeLens(
		codeLens: vscode.CodeLens,
		_token: vscode.CancellationToken
	) {
		const { document } = this.codeLensesMeta.get(codeLens)!;
		this.codeLensesMeta.delete(codeLens);
		const { range } = codeLens;
		const { scriptPath, argsStart } = this.parseCodegenMessage(document, range);
		if (!scriptPath) {
			codeLens.command = {
				title: 'Select Script',
				command: 'inline-codegen.selectScript',
				arguments: [document, argsStart],
			};
			return codeLens;
		}

		const regionRange = this.getRegionRange(document, range.start.line + 1);
		if (!regionRange) {
			codeLens.command = {
				title: 'Add #endregion',
				command: 'inline-codegen.addEndregion',
				arguments: [document, new vscode.Position(range.start.line + 1, 0)],
			};
			return codeLens;
		}

		codeLens.command = {
			title: 'Generate',
			command: 'inline-codegen.generate',
			arguments: [document, regionRange, scriptPath],
		};
		return codeLens;
	}

	private parseCodegenMessage = (
		document: vscode.TextDocument,
		range: vscode.Range
	): { scriptPath?: string; argsStart: vscode.Position } => {
		const text = document.getText(range);
		const [, , scriptPath] = text.split(/\s+/);
		return {
			scriptPath,
			argsStart: new vscode.Position(
				range.start.line,
				range.start.character + text.indexOf('codegen') + 'codegen'.length
			),
		};
	};

	private getRegionRange = (
		document: vscode.TextDocument,
		initialLineIndex: number
	): vscode.Range | undefined => {
		const { lineCount } = document;
		const regionRegex = /\/\/\s*#region/;
		const endregionRegex = /\/\/\s*#endregion/;

		let currentLineIndex = initialLineIndex;
		let line = document.lineAt(initialLineIndex);

		while (!endregionRegex.test(line.text)) {
			if (regionRegex.test(line.text)) {
				return;
			}

			currentLineIndex++;
			if (lineCount <= currentLineIndex) {
				return;
			}

			line = document.lineAt(currentLineIndex);
		}

		return new vscode.Range(initialLineIndex, 0, currentLineIndex, 0);
	};
}
