import { store as blockEditorStore } from '@wordpress/block-editor';
import { useSelect } from '@wordpress/data';
import { addFilter } from '@wordpress/hooks';
import { __ } from '@wordpress/i18n';
import { iconPath, previewSvg, useIconImage, useResource } from './icons';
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
			const isPost = props.name === 'core/post-navigation-link';
			const direction =
				props.name === 'core/query-pagination-previous'
					? 'Previous'
					: 'Next';
			const name =
				values?.[ isPost ? 'odpiIcon' : `odpi${ direction }Icon` ];
			const imageId = values?.odpiEnabled
				? values[ isPost ? 'odpiImageId' : `odpi${ direction }ImageId` ]
				: 0;
			const image = useIconImage( imageId );
			const icon = useResource(
				values?.odpiEnabled && ! imageId ? iconPath( name ) : null
			);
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
			const content = icon.data?.content
				? previewSvg( icon.data.content )
				: '';
			if ( ! image.url && ! content ) {
				return (
					<BlockListBlock
						{ ...props }
						className={ className }
						wrapperProps={ wrapperProps }
					/>
				);
			}
			const fixedColor =
				!! image.url ||
				/(?:fill|stroke)=["'](?!none|currentColor)[^"']+["']/i.test(
					content
				);
			const url =
				image.url ||
				`data:image/svg+xml,${ encodeURIComponent( content ) }`;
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
							'--odpi-preview': `url(${ JSON.stringify( url ) })`,
							'--odpi-icon-size':
								iconSize( values.odpiIconSize ) || undefined,
						},
					} }
				/>
			);
		}
);
