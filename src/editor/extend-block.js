import { InspectorControls } from '@wordpress/block-editor';
import { PanelBody, SelectControl, ToggleControl } from '@wordpress/components';
import { addFilter } from '@wordpress/hooks';
import { __ } from '@wordpress/i18n';
import IconPicker from './IconPicker';
import IconSizeControl from './IconSizeControl';

const imageAttribute = { type: 'integer', default: 0 };
const attributes = {
	odpiEnabled: { type: 'boolean', default: false },
	odpiIconSize: { type: 'string', default: '' },
	odpiIconAlignment: {
		type: 'string',
		enum: [ 'top', 'center', 'bottom' ],
		default: 'center',
	},
	odpiPreviousIcon: { type: 'string', default: '' },
	odpiNextIcon: { type: 'string', default: '' },
	odpiPreviousImageId: imageAttribute,
	odpiNextImageId: imageAttribute,
};
export const isLink = ( name ) =>
	[ 'core/query-pagination-previous', 'core/query-pagination-next' ].includes(
		name
	);

export function extendSettings( settings, name ) {
	const context = Object.fromEntries(
		Object.keys( attributes ).map( ( key ) => [
			`od-navigation-icons/${ key }`,
			key,
		] )
	);
	if ( name === 'core/query-pagination' ) {
		return {
			...settings,
			attributes: { ...settings.attributes, ...attributes },
			providesContext: { ...settings.providesContext, ...context },
		};
	}
	if ( name === 'core/post-navigation-link' ) {
		return {
			...settings,
			attributes: {
				...settings.attributes,
				odpiEnabled: attributes.odpiEnabled,
				odpiIconSize: attributes.odpiIconSize,
				odpiIconAlignment: attributes.odpiIconAlignment,
				odpiIcon: { type: 'string', default: '' },
				odpiImageId: imageAttribute,
				odpiIconOnly: { type: 'boolean', default: false },
			},
		};
	}
	return isLink( name )
		? {
				...settings,
				usesContext: [
					...new Set( [
						...( settings.usesContext || [] ),
						...Object.keys( context ),
					] ),
				],
			}
		: settings;
}
addFilter(
	'blocks.registerBlockType',
	'od-navigation-icons/attributes',
	extendSettings
);

addFilter(
	'editor.BlockEdit',
	'od-navigation-icons/inspector',
	( BlockEdit ) =>
		function PaginationEdit( props ) {
			const isPost = props.name === 'core/post-navigation-link';
			if ( props.name !== 'core/query-pagination' && ! isPost ) {
				const context =
					isLink( props.name ) &&
					props.context?.[ 'od-navigation-icons/odpiEnabled' ]
						? { ...props.context, paginationArrow: 'arrow' }
						: props.context;
				return <BlockEdit { ...props } context={ context } />;
			}
			const { attributes: values, setAttributes } = props;
			return (
				<>
					<BlockEdit
						{ ...props }
						attributes={
							isPost && values.odpiEnabled
								? { ...values, arrow: 'arrow' }
								: values
						}
					/>
					<InspectorControls>
						<PanelBody
							title={ __(
								'Custom icons',
								'od-navigation-icons'
							) }
						>
							<ToggleControl
								label={ __(
									'Use custom icons',
									'od-navigation-icons'
								) }
								checked={ !! values.odpiEnabled }
								onChange={ ( enabled ) =>
									setAttributes( { odpiEnabled: enabled } )
								}
							/>
							{ values.odpiEnabled && (
								<>
									<p>
										{ __(
											'Custom mode overrides the standard arrow display. Disabling it restores your standard arrow setting. An empty selection uses the standard arrow.',
											'od-navigation-icons'
										) }
									</p>
									{ ! isPost &&
										values.paginationArrow === 'none' && (
											<p>
												{ __(
													'For icons without text, first choose Arrow or Chevron in the standard arrow setting, then turn off Show label text.',
													'od-navigation-icons'
												) }
											</p>
										) }
									{ isPost && (
										<ToggleControl
											label={ __(
												'Show icon only',
												'od-navigation-icons'
											) }
											help={ __(
												'The icon remains clickable. Link text is kept for screen readers.',
												'od-navigation-icons'
											) }
											checked={ !! values.odpiIconOnly }
											onChange={ ( iconOnly ) =>
												setAttributes( {
													odpiIconOnly: iconOnly,
												} )
											}
										/>
									) }
									{ isPost ? (
										<IconPicker
											label={ __(
												'Post link icon',
												'od-navigation-icons'
											) }
											value={ values.odpiIcon }
											imageId={ values.odpiImageId }
											onChange={ ( value, imageId ) =>
												setAttributes( {
													odpiIcon: value,
													odpiImageId: imageId,
												} )
											}
										/>
									) : (
										<>
											<IconPicker
												label={ __(
													'Previous page icon',
													'od-navigation-icons'
												) }
												value={
													values.odpiPreviousIcon
												}
												imageId={
													values.odpiPreviousImageId
												}
												onChange={ ( value, imageId ) =>
													setAttributes( {
														odpiPreviousIcon: value,
														odpiPreviousImageId:
															imageId,
													} )
												}
											/>
											<IconPicker
												label={ __(
													'Next page icon',
													'od-navigation-icons'
												) }
												value={ values.odpiNextIcon }
												imageId={
													values.odpiNextImageId
												}
												onChange={ ( value, imageId ) =>
													setAttributes( {
														odpiNextIcon: value,
														odpiNextImageId:
															imageId,
													} )
												}
											/>
										</>
									) }
									<IconSizeControl
										value={ values.odpiIconSize }
										onChange={ ( value ) =>
											setAttributes( {
												odpiIconSize: value,
											} )
										}
									/>
									<SelectControl
										label={ __(
											'Icon vertical alignment',
											'od-navigation-icons'
										) }
										value={ values.odpiIconAlignment }
										options={ [
											{
												label: __(
													'Top',
													'od-navigation-icons'
												),
												value: 'top',
											},
											{
												label: __(
													'Center',
													'od-navigation-icons'
												),
												value: 'center',
											},
											{
												label: __(
													'Bottom',
													'od-navigation-icons'
												),
												value: 'bottom',
											},
										] }
										onChange={ ( value ) =>
											setAttributes( {
												odpiIconAlignment: value,
											} )
										}
										__next40pxDefaultSize
										__nextHasNoMarginBottom
									/>
								</>
							) }
						</PanelBody>
					</InspectorControls>
				</>
			);
		}
);
