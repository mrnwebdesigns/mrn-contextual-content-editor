(function () {
	'use strict';

	var config = window.MRNContextualContentEditorFocus || {};
	var highlightedClass = 'mrn-cce-admin-focus-target';

	function cssEscape(value) {
		if (window.CSS && window.CSS.escape) {
			return window.CSS.escape(value);
		}

		return String(value).replace(/["\\]/g, '\\$&');
	}

	function isVisible(element) {
		return Boolean(element && element.offsetParent !== null);
	}

	function clickElement(element) {
		if (!element) {
			return;
		}

		element.dispatchEvent(new MouseEvent('click', {
			bubbles: true,
			cancelable: true,
			view: window
		}));
	}

	function queryAll(scope, selector) {
		try {
			return Array.prototype.slice.call(scope.querySelectorAll(selector));
		} catch (error) {
			return [];
		}
	}

	function fieldSelector(step) {
		// Names can repeat under different keys. Never broaden an exact key match.
		if (step.key) {
			return '.acf-field[data-key="' + cssEscape(step.key) + '"]';
		}
		return step.name ? '.acf-field[data-name="' + cssEscape(step.name) + '"]' : '';
	}

	function revealRow(row) {
		if (!row || !row.classList || !row.classList.contains('-collapsed')) {
			return;
		}

		clickElement(row.querySelector('.acf-accordion-title, .acf-row-handle .acf-icon.-collapse, .acf-fc-layout-handle, .acf-fc-layout-order'));
	}

	function revealAcfContainers(field) {
		var current = field;
		while (current && current !== document.body) {
			if (current.classList && current.classList.contains('-collapsed')) {
				revealRow(current);
			}

			current = current.parentElement;
		}
	}

	function revealAcfTabs(field) {
		var scope = field.closest('.acf-postbox, .acf-fields') || document;
		var buttons = Array.prototype.slice.call(scope.querySelectorAll('.acf-tab-button, .acf-tab-wrap a[data-key]'));
		var attempts = 0;

		while (!isVisible(field) && attempts < 2) {
			buttons.some(function (button) {
				clickElement(button);
				return isVisible(field);
			});
			attempts += 1;
		}
	}

	function findFieldInScope(scope, step) {
		var selector = fieldSelector(step);
		if (!selector) {
			return null;
		}

		var fields = queryAll(scope, selector).filter(function (candidate) {
			return !candidate.closest('.acf-clone');
		});
		return fields.length === 1 ? fields[0] : null;
	}

	function getTopLevelRows(scope, kind) {
		var selectors = kind === 'flexible_content'
			? [
				':scope > .acf-input > .acf-flexible-content > .values > .layout:not(.acf-clone)',
				':scope > .acf-input > .acf-flexible-content > .values > .acf-row:not(.acf-clone)'
			]
			: [
				':scope > .acf-input > .acf-repeater > table > tbody > .acf-row:not(.acf-clone)',
				':scope > .acf-input > .acf-repeater .acf-row:not(.acf-clone)'
			];

		var rows = [];
		selectors.some(function (selector) {
			rows = queryAll(scope, selector);
			return rows.length > 0;
		});

		if (rows.length) {
			return rows;
		}

		return kind === 'flexible_content'
			? queryAll(scope, '.acf-flexible-content .layout:not(.acf-clone)')
			: queryAll(scope, '.acf-repeater .acf-row:not(.acf-clone)');
	}

	function findRowInScope(scope, step) {
		if (!Number.isInteger(step.index) || step.index < 0) {
			return null;
		}

		var rows = getTopLevelRows(scope, step.kind).filter(function (row) {
			return !row.closest('.acf-clone') && row.closest('.acf-field') === scope;
		});
		var row = rows[step.index];
		if (!row || (step.layout && row.getAttribute('data-layout') !== step.layout)) {
			return null;
		}
		return row;
	}

	function findAcfFieldByPath(path) {
		if (!Array.isArray(path) || !path.length) {
			return null;
		}

		var scope = document;
		var field = null;

		for (var index = 0; index < path.length; index += 1) {
			var step = path[index] || {};
			if (step.type === 'field') {
				field = findFieldInScope(scope, step);
				if (!field) {
					return null;
				}

				revealAcfContainers(field);
				revealAcfTabs(field);
				scope = field;
				continue;
			}

			if (step.type === 'row') {
				var row = findRowInScope(scope, step);
				if (!row) {
					return null;
				}

				revealRow(row);
				scope = row;
			}
		}

		return field;
	}

	function focusInside(element) {
		var focusSelector = 'input:not([type="hidden"]), textarea, select, [contenteditable="true"], iframe';
		var focusable = element.matches(focusSelector) ? element : queryAll(element, focusSelector).find(function (control) {
			return isVisible(control) && !control.disabled;
		});
		if (!focusable) {
			focusable = queryAll(element, 'button:not(:disabled), a[href]').find(isVisible);
		}
		if (!focusable) {
			return;
		}

		if (focusable.tagName === 'IFRAME' && focusable.contentWindow) {
			focusable.contentWindow.focus();
			return;
		}

		try {
			focusable.focus({ preventScroll: true });
		} catch (error) {
			focusable.focus();
		}
	}

	function selectTextNode(root, text) {
		if (!root || !text) {
			return false;
		}

		var needle = text.toLocaleLowerCase();
		var child = root.firstChild;
		while (child) {
			if (child.nodeType === 3) {
				var value = child.nodeValue || '';
				var index = value.toLocaleLowerCase().indexOf(needle);
				if (index !== -1) {
					var ownerDocument = child.ownerDocument || document;
					var selection = ownerDocument.defaultView && ownerDocument.defaultView.getSelection ? ownerDocument.defaultView.getSelection() : null;
					if (!selection) {
						return false;
					}

					var range = ownerDocument.createRange();
					range.setStart(child, index);
					range.setEnd(child, index + text.length);
					selection.removeAllRanges();
					selection.addRange(range);
					if (child.parentElement) {
						child.parentElement.scrollIntoView({ block: 'center', behavior: 'smooth' });
					}
					return true;
				}
			} else if (child.nodeType === 1 && selectTextNode(child, text)) {
				return true;
			}

			child = child.nextSibling;
		}

		return false;
	}

	function selectMatchingText(field) {
		var text = String(config.focus_text || '').trim();
		if (!field || !text) {
			return false;
		}

		var textareas = queryAll(field, 'textarea');
		for (var index = 0; index < textareas.length; index += 1) {
			var textarea = textareas[index];
			var editor = textarea.id && window.tinymce && window.tinymce.get ? window.tinymce.get(textarea.id) : null;
			if (editor && (!editor.isHidden || !editor.isHidden()) && editor.getBody && editor.getBody()) {
				editor.focus();
				if (selectTextNode(editor.getBody(), text)) {
					field.classList.add('mrn-cce-admin-focus-text-match');
					return true;
				}
			}

			var rawIndex = String(textarea.value || '').toLocaleLowerCase().indexOf(text.toLocaleLowerCase());
			if (rawIndex !== -1 && textarea.setSelectionRange && isVisible(textarea)) {
				focusInside(textarea);
				textarea.setSelectionRange(rawIndex, rawIndex + text.length);
				field.classList.add('mrn-cce-admin-focus-text-match');
				return true;
			}
		}

		var frames = queryAll(field, 'iframe');
		for (var frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
			var frame = frames[frameIndex];
			var frameBody = frame.contentDocument && frame.contentDocument.body ? frame.contentDocument.body : null;
			if (frameBody && selectTextNode(frameBody, text)) {
				if (frame.contentWindow) {
					frame.contentWindow.focus();
				}
				field.classList.add('mrn-cce-admin-focus-text-match');
				return true;
			}
		}

		return false;
	}

	function markAndScroll(element) {
		if (!isVisible(element)) {
			return false;
		}

		document.querySelectorAll('.' + highlightedClass).forEach(function (node) {
			node.classList.remove(highlightedClass);
		});

		element.classList.add(highlightedClass);
		element.scrollIntoView({ block: 'center', behavior: 'instant' });
		focusInside(element);
		return true;
	}

	function focusAcfField() {
		// A row may still be loading or have been deleted. Never switch to another row.
		var field = config.acf_path && config.acf_path.length
			? findAcfFieldByPath(config.acf_path)
			: findFieldInScope(document, { key: config.acf_key, name: config.acf_name });

		if (!field) {
			return false;
		}
		revealAcfContainers(field);
		revealAcfTabs(field);
		if (!markAndScroll(field)) {
			return false;
		}
		if (config.focus_text) {
			selectMatchingText(field);
		}
		return true;
	}

	function focusCoreField() {
		var target = null;
		if (config.core === 'title') {
			target = document.getElementById('title');
		} else if (config.core === 'content') {
			var editor = window.tinymce && window.tinymce.get('content');
			if (editor && editor.getBody() && !editor.isHidden()) {
				editor.focus();
				return markAndScroll(editor.getContainer().querySelector('iframe'));
			}
			target = document.getElementById('content');
		} else if (config.core === 'excerpt') {
			target = document.getElementById('excerpt') || document.getElementById('postexcerpt');
		} else if (config.core === 'thumbnail') {
			target = document.getElementById('postimagediv');
		}
		return markAndScroll(target);
	}

	var delays = [250, 650, 700, 1400];
	var timer;
	var interactions = ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart'];

	function stop() {
		window.clearTimeout(timer);
		interactions.forEach(function (type) {
			document.removeEventListener(type, stop, true);
		});
	}

	function attempt() {
		var focused = config.acf_key || config.acf_name ? focusAcfField() : focusCoreField();
		if (focused || !delays.length) {
			stop();
			return;
		}
		timer = window.setTimeout(attempt, delays.shift());
	}

	function start() {
		interactions.forEach(function (type) {
			document.addEventListener(type, stop, true);
		});
		timer = window.setTimeout(attempt, delays.shift());
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start, { once: true });
	} else {
		start();
	}
}());
