import { store as blockEditorStore } from '@wordpress/block-editor';
import { useSelect } from '@wordpress/data';
import { addFilter } from '@wordpress/hooks';
import { __ } from '@wordpress/i18n';
import { iconPath, previewSvg, useResource } from './icons';
import { isLink } from './extend-block';
import { iconSize } from './size';

// エディターのDOMを書き換えず、公開wrapperPropsでコアの矢印にプレビューを重ねる。
addFilter(
	'editor.BlockListBlock',
	'od-navigation-icons/preview',
	( BlockListBlock ) =>
		function PaginationPreview( props ) {
			const values = useSelect(
				( select ) => {
					if ( props.name === 'core/post-navigation-link' ) {
						return select( blockEditorStore ).getBlockAttributes(
							props.clientId
						);
					}
					if ( ! isLink( props.name ) ) {
						return null;
					}
					const editor = select( blockEditorStore );
					const parent = editor
						.getBlockParents( props.clientId, true )
						.find(
							( id ) =>
								editor.getBlockName( id ) ===
								'core/query-pagination'
						);
					return parent ? editor.getBlockAttributes( parent ) : null;
				},
				[ props.clientId, props.name ]
			);
			const key =
				props.name === 'core/query-pagination-previous'
					? 'odpiPreviousIcon'
					: 'odpiNextIcon';
			const name = values?.odpiEnabled
				? values[
						props.name === 'core/post-navigation-link'
							? 'odpiIcon'
							: key
					]
				: '';
			const icon = useResource( iconPath( name ) );
			const wrapperProps = { ...props.wrapperProps };
			const className = `${ props.className || '' }${ props.name === 'core/post-navigation-link' && values?.odpiEnabled && values.odpiIconOnly ? ' odpi-post-icon-only' : '' }`;
			if (
				isLink( props.name ) &&
				values?.odpiEnabled &&
				values.showLabel === false
			) {
				wrapperProps[ 'aria-label' ] =
					props.attributes.label ||
					( props.name === 'core/query-pagination-previous'
						? __( 'Previous Page' )
						: __( 'Next Page' ) );
			}
			if ( ! icon.data?.content ) {
				return (
					<BlockListBlock
						{ ...props }
						className={ className }
						wrapperProps={ wrapperProps }
					/>
				);
			}
			const content = previewSvg( icon.data.content );
			const fixedColor =
				/(?:fill|stroke)=["'](?!none|currentColor)[^"']+["']/i.test(
					content
				);
			const url = `url("data:image/svg+xml,${ encodeURIComponent( content ) }")`;
			const { odpiIconAlignment: alignment } = values;
			const alignmentClass = [ 'top', 'bottom' ].includes( alignment )
				? ` odpi-icon-align-${ alignment }`
				: '';
			return (
				<BlockListBlock
					{ ...props }
					className={ `${ className } odpi-preview${ fixedColor ? ' odpi-preview-fixed' : '' }${ alignmentClass }` }
					wrapperProps={ {
						...wrapperProps,
						style: {
							...props.wrapperProps?.style,
							'--odpi-preview': url,
							'--odpi-icon-size':
								iconSize( values.odpiIconSize ) || undefined,
						},
					} }
				/>
			);
		}
);
