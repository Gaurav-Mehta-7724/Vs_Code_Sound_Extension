"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = require("vscode");
const path = require("path");
const fs = require("fs");
// sound-play supports native windows/mac audio playback for mp3
const soundPlayer = require('sound-play');
function activate(context) {
    console.log('Extension "Code Execution Sound Alert" is now active!');
    // Map to keep track of terminal output buffers scoped to the specific execution
    const terminalDataMap = new Map();
    // 1. Listen for new commands starting to capture output via read()
    const startCommandDisposable = vscode.window.onDidStartTerminalShellExecution(async (e) => {
        try {
            let currentData = "";
            // Stream the execution output
            for await (const data of e.execution.read()) {
                if (currentData.length < 50000) {
                    currentData += data;
                }
            }
            terminalDataMap.set(e.execution, currentData);
        }
        catch (error) {
            console.error("Error reading terminal data stream:", error);
        }
    });
    // 2. Analyze output and play sound when command finishes
    const endCommandDisposable = vscode.window.onDidEndTerminalShellExecution(e => {
        const config = vscode.workspace.getConfiguration('codeSound');
        if (!config.get('enable')) {
            return; // Sounds are disabled in settings
        }
        const output = (terminalDataMap.get(e.execution) || "").toLowerCase();
        terminalDataMap.delete(e.execution); // Clear buffer
        // Analyze the terminal output for success/error keywords
        const hasCompileError = output.includes("compilation error") ||
            output.includes("compiler error") ||
            output.includes("syntax error");
        const hasRuntimeError = output.includes("error") ||
            output.includes("exception") ||
            output.includes("failed") ||
            (e.exitCode !== undefined && e.exitCode !== 0);
        let soundType = 'successSound';
        let message = 'Execution finished successfully!';
        // Priority behavior: compilation errors over runtime errors, otherwise success
        if (hasCompileError) {
            soundType = 'compileSound';
            message = 'Compilation error detected.';
        }
        else if (hasRuntimeError) {
            soundType = 'errorSound';
            message = 'Runtime error or failure detected.';
        }
        playSound(context, soundType, message, config);
    });
    context.subscriptions.push(startCommandDisposable, endCommandDisposable);
}
function playSound(context, soundKey, message, config) {
    let soundPath = config.get(soundKey);
    // Fallback if settings are somehow blank
    if (!soundPath) {
        soundPath = `sounds/${soundKey === 'errorSound' ? 'error' : soundKey === 'compileSound' ? 'compile' : 'success'}.mp3`;
    }
    // Resolve absolute path if relative path is provided in settings
    if (!path.isAbsolute(soundPath)) {
        soundPath = path.join(context.extensionPath, soundPath);
    }
    if (fs.existsSync(soundPath)) {
        soundPlayer.play(soundPath).catch((err) => {
            console.error(`Error playing sound: ${err}`);
            vscode.window.showErrorMessage(`Failed to play sound: ${err.message || err}`);
        });
        // Show notification alongside the sound behavior
        vscode.window.showInformationMessage(`🎵 ${message}`);
    }
    else {
        vscode.window.showWarningMessage(`Sound file not found: ${soundPath}. Please check your Code Sound Alert settings.`);
    }
}
function deactivate() { }
//# sourceMappingURL=extension.js.map