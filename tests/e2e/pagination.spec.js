const { test, expect } = require( '@playwright/test' );
const { execFileSync } = require( 'node:child_process' );
const fixture = require( './fixture.json' );

function cli( ...args ) {
	return execFileSync( 'node_modules/.bin/wp-env', [ 'run', 'cli', 'wp', ...args ], { encoding: 'utf8' } );
}

async function login( page ) {
	await page.goto( '/wp-login.php' );
	await page.locator( '#user_login' ).fill( 'admin' );
	await page.locator( '#user_pass' ).fill( 'password' );
	await page.locator( '#wp-submit' ).click();
	await page.waitForURL( /wp-admin/ );
}

async function selectPagination( page ) {
	await page.evaluate( () => {
		const editor = wp.data.select( 'core/block-editor' );
		const find = ( blocks ) => blocks.flatMap( ( block ) => [ block, ...find( block.innerBlocks || [] ) ] );
		const parent = find( editor.getBlocks() ).find( ( block ) => block.name === 'core/query-pagination' );
		wp.data.dispatch( 'core/block-editor' ).selectBlock( parent.clientId );
		wp.data.dispatch( 'core/interface' ).enableComplementaryArea( 'core', 'edit-post/block' );
	} );
}

test( 'アイコンの選択・キーボード操作・保存とエディタープレビュー', async ( { page } ) => {
	const errors = [];
	page.on( 'pageerror', ( error ) => errors.push( error.message ) );
	await login( page );
	await page.goto( `/wp-admin/post.php?post=${ fixture.page }&action=edit` );
	await expect.poll( () => page.evaluate( () => !! window.wp?.data?.select( 'core/block-editor' )?.getBlocks()?.length ) ).toBe( true );
	await page.evaluate( () => wp.data.dispatch( 'core/preferences' ).set( 'core/edit-post', 'welcomeGuide', false ) );
	await selectPagination( page );
	const toggle = page.getByRole( 'checkbox', { name: /Use custom icons|カスタムアイコンを使用/ } );
	await expect( toggle ).toBeChecked();
	await page.getByLabel( /^(Icon size|アイコンサイズ)$/ ).fill( '36' );
	await page.getByRole( 'button', { name: /Choose icon|アイコンを選択/ } ).last().click();
	const modal = page.getByRole( 'dialog' );
	await expect( modal ).toBeVisible();
	await modal.getByRole( 'tab', { name: 'ODPI E2E Collection', exact: true } ).click();
	await expect( modal.locator( '.odpi-icon-grid button' ) ).toHaveCount( 48 );
	const search = modal.getByRole( 'searchbox' );
	await search.fill( 'test-1199' );
	await expect( modal.locator( '.odpi-icon-grid button' ) ).toHaveCount( 1 );
	const chosen = modal.getByRole( 'button', { name: 'odpi-e2e/test-1199', exact: true } );
	await chosen.focus();
	await page.keyboard.press( 'Enter' );
	await expect( modal ).not.toBeVisible();
	await expect.poll( () => page.evaluate( () => {
		const frame = document.querySelector( 'iframe[name="editor-canvas"]' );
		const doc = frame?.contentDocument || document;
		return doc.querySelector( '.odpi-preview.wp-block-query-pagination-next' )?.style.getPropertyValue( '--odpi-preview' ) || '';
	} ) ).toContain( 'data:image/svg+xml' );
	const alignment = page.getByLabel( /^(Icon vertical alignment|アイコンの上下揃え)$/ );
	const previewAlignment = () => page.evaluate( () => {
		const doc = document.querySelector( 'iframe[name="editor-canvas"]' )?.contentDocument || document;
		const arrow = doc.querySelector( '.odpi-preview .wp-block-query-pagination-next-arrow' );
		return arrow ? getComputedStyle( arrow ).verticalAlign : '';
	} );
	await expect( alignment ).toHaveValue( 'center' );
	await expect.poll( previewAlignment ).toBe( 'middle' );
	await alignment.selectOption( 'bottom' );
	await expect.poll( previewAlignment ).toBe( 'bottom' );
	await alignment.selectOption( 'top' );
	await expect.poll( previewAlignment ).toBe( 'top' );
	await page.evaluate( async () => { await wp.data.dispatch( 'core/editor' ).savePost(); } );
	await page.reload();
	await expect.poll( () => page.evaluate( () => {
		const find = ( blocks ) => blocks.flatMap( ( block ) => [ block, ...find( block.innerBlocks || [] ) ] );
		return find( wp.data.select( 'core/block-editor' ).getBlocks() ).find( ( block ) => block.name === 'core/query-pagination' )?.attributes.odpiNextIcon;
	} ) ).toBe( 'odpi-e2e/test-1199' );
	await selectPagination( page );
	await expect( alignment ).toHaveValue( 'top' );
	await toggle.uncheck();
	await expect( page.getByRole( 'button', { name: /Choose icon|アイコンを選択/ } ) ).toHaveCount( 0 );
	await expect.poll( () => page.evaluate( () => {
		const find = ( blocks ) => blocks.flatMap( ( block ) => [ block, ...find( block.innerBlocks || [] ) ] );
		return find( wp.data.select( 'core/block-editor' ).getBlocks() ).find( ( block ) => block.name === 'core/query-pagination' )?.attributes.paginationArrow;
	} ) ).toBe( 'chevron' );
	await toggle.check();
	await page.evaluate( async () => { await wp.data.dispatch( 'core/editor' ).savePost(); } );
	expect( errors ).toEqual( [] );
} );

test( '画像のアップロード・ライブラリからの選択・保存', async ( { page } ) => {
	const name = `odpi-image-${ Date.now() }`;
	const pageId = Number( cli( 'eval', `echo wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => '${ name }', 'post_content' => get_post( ${ fixture.page } )->post_content ) );` ).trim() );
	expect( pageId ).toBeGreaterThan( 0 );
	try {
		await login( page );
		await page.goto( `/wp-admin/post.php?post=${ pageId }&action=edit` );
		await expect.poll( () => page.evaluate( () => !! window.wp?.data?.select( 'core/block-editor' )?.getBlocks()?.length ) ).toBe( true );
		await page.evaluate( () => wp.data.dispatch( 'core/preferences' ).set( 'core/edit-post', 'welcomeGuide', false ) );
		await selectPagination( page );

		await page.getByLabel( /^(Icon size|アイコンサイズ)$/ ).fill( '30' );
		const pickers = page.locator( '.odpi-picker' );
		const chooseImage = /^(Choose image|画像を選択)$/;
		const modal = page.locator( '.media-modal' );
		const confirm = modal.locator( '.media-button-select' );
		await pickers.first().getByRole( 'button', { name: chooseImage } ).click();
		await modal.getByRole( 'tab', { name: /Upload files|ファイルをアップロード/i } ).click();
		const upload = page.waitForEvent( 'filechooser' );
		await modal.locator( '.uploader-inline .browser' ).click();
		await ( await upload ).setFiles( {
			name: `${ name }.png`,
			mimeType: 'image/png',
			buffer: Buffer.from( 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64' ),
		} );
		await expect( confirm ).toBeEnabled();
		await confirm.click();
		await expect( pickers.first().locator( 'img' ) ).toHaveAttribute( 'src', new RegExp( name ) );

		await pickers.last().getByRole( 'button', { name: chooseImage } ).click();
		await modal.getByRole( 'tab', { name: /Media library|メディアライブラリ/i } ).click();
		await modal.locator( '.attachment' ).filter( { has: page.locator( `img[src*="${ name }"]` ) } ).click();
		await confirm.click();
		await expect( pickers.last().locator( 'img' ) ).toBeVisible();
		await expect.poll( () => page.evaluate( () => {
			const doc = document.querySelector( 'iframe[name="editor-canvas"]' )?.contentDocument || document;
			return doc.querySelectorAll( '.odpi-preview-fixed' ).length;
		} ) ).toBe( 2 );

		await page.evaluate( async () => { await wp.data.dispatch( 'core/editor' ).savePost(); } );
		await page.reload();
		await expect.poll( () => page.evaluate( () => !! window.wp?.data?.select( 'core/block-editor' )?.getBlocks()?.length ) ).toBe( true );
		await selectPagination( page );
		await expect( pickers.getByRole( 'button', { name: /Replace image|画像を差し替え/ } ) ).toHaveCount( 2 );

		await page.goto( `/?page_id=${ pageId }&query-9821-page=2` );
		const images = page.locator( 'a:is(.wp-block-query-pagination-previous, .wp-block-query-pagination-next) img.odpi-icon' );
		await expect( images ).toHaveCount( 2 );
		await expect( images.first() ).toHaveAttribute( 'alt', '' );
		await expect( images.last() ).toHaveAttribute( 'src', new RegExp( name ) );
		await expect( images.last() ).toHaveCSS( 'width', '30px' );
	} finally {
		cli( 'eval', `$image = get_page_by_path( '${ name }', OBJECT, 'attachment' ); if ( $image ) { wp_delete_attachment( $image->ID, true ); } wp_delete_post( ${ pageId }, true );` );
	}
} );

test( 'フロントのSVGとEnhanced Paginationの遷移', async ( { page } ) => {
	await page.goto( `/?page_id=${ fixture.page }&query-9821-page=2` );
	const previous = page.locator( 'a.wp-block-query-pagination-previous' );
	const next = page.locator( 'a.wp-block-query-pagination-next' );
	await expect( previous.locator( 'svg.odpi-icon' ) ).toHaveCount( 1 );
	await expect( next.locator( 'svg.odpi-icon' ) ).toHaveCount( 1 );
	await expect( next.locator( 'svg.odpi-icon' ) ).toHaveCSS( 'width', '36px' );
	await expect( previous.locator( 'span:has(> svg.odpi-icon)' ) ).toHaveCSS( 'vertical-align', 'top' );
	await expect( next.locator( 'span:has(> svg.odpi-icon)' ) ).toHaveCSS( 'vertical-align', 'top' );
	await expect( next ).toHaveAttribute( 'data-wp-on--click', 'core/query::actions.navigate' );
	await next.click();
	await expect( page ).toHaveURL( /query-9821-page=3/ );
	await expect( previous ).toHaveAttribute( 'href', /query-9821-page=2/ );
} );

test( '外部コレクションの停止と再登録、プラグイン停止時のリンク', async ( { page } ) => {
	try {
		cli( 'option', 'update', 'odpi_e2e_icons_disabled', '1' );
		await page.goto( `/?page_id=${ fixture.page }&query-9821-page=2` );
		await expect( page.locator( '.wp-block-query-pagination-next svg' ) ).toHaveCount( 0 );
		await expect( page.locator( '.wp-block-query-pagination-next-arrow' ) ).toHaveText( '→' );
		cli( 'option', 'delete', 'odpi_e2e_icons_disabled' );
		await page.reload();
		await expect( page.locator( '.wp-block-query-pagination-next svg' ) ).toHaveCount( 1 );
		cli( 'plugin', 'deactivate', 'od-navigation-icons' );
		await page.reload();
		await expect( page.locator( '.wp-block-query-pagination-next svg' ) ).toHaveCount( 0 );
		await page.locator( 'a.wp-block-query-pagination-next' ).click();
		await expect( page ).toHaveURL( /query-9821-page=3/ );
	} finally {
		cli( 'option', 'delete', 'odpi_e2e_icons_disabled' );
		cli( 'plugin', 'activate', 'od-navigation-icons' );
	}
} );

test( 'サイトエディターでテンプレートを保存・再編集できる', async ( { page } ) => {
	await login( page );
	await page.goto( `/wp-admin/site-editor.php?postId=${ encodeURIComponent( fixture.templateId ) }&postType=wp_template&canvas=edit` );
	await expect.poll( () => page.evaluate( () => !! window.wp?.data?.select( 'core/block-editor' )?.getBlocks()?.length ), { timeout: 15000 } ).toBe( true );
	await page.evaluate( () => wp.data.dispatch( 'core/preferences' ).set( 'core/edit-site', 'welcomeGuide', false ) );
	await selectPagination( page );
	const toggle = page.getByRole( 'checkbox', { name: /Use custom icons|カスタムアイコンを使用/ } );
	await expect( toggle ).toBeChecked();
	await page.getByRole( 'button', { name: /^(Choose image|画像を選択)$/ } ).first().click();
	const media = page.locator( '.media-modal' );
	await expect( media ).toBeVisible();
	await media.locator( '.media-modal-close' ).click();
	await expect( media ).toBeHidden();
	await page.evaluate( () => {
		const editor = wp.data.select( 'core/block-editor' );
		wp.data.dispatch( 'core/block-editor' ).updateBlockAttributes( editor.getSelectedBlockClientId(), { odpiNextIcon: 'core/plus', showLabel: false } );
	} );
	await expect.poll( () => page.evaluate( () => {
		const frame = document.querySelector( 'iframe[name="editor-canvas"]' );
		return ( frame?.contentDocument || document ).querySelectorAll( '.odpi-preview' ).length;
	} ) ).toBe( 2 );
	await page.evaluate( async () => { await wp.data.dispatch( 'core/editor' ).savePost(); } );
	await page.reload();
	await expect.poll( () => page.evaluate( () => {
		const find = ( blocks ) => blocks.flatMap( ( block ) => [ block, ...find( block.innerBlocks || [] ) ] );
		return find( wp.data.select( 'core/block-editor' ).getBlocks() ).find( ( block ) => block.name === 'core/query-pagination' )?.attributes.odpiNextIcon;
	} ), { timeout: 15000 } ).toBe( 'core/plus' );
	await page.screenshot( { path: 'test-results/site-editor.png', fullPage: true } );
} );

test( 'アイコンのみのリンクのアクセシブルネームと余白', async ( { page } ) => {
	// 投稿本文はCLI出力から復元せず、PHP内で一時変更・復元する。
	cli( 'eval', `$p = get_post(${ fixture.page }); update_option('odpi_e2e_original_content', $p->post_content); wp_update_post(array('ID' => $p->ID, 'post_content' => str_replace('"odpiEnabled":true', '"showLabel":false,"odpiEnabled":true', $p->post_content)));` );
	try {
		await page.goto( `/?page_id=${ fixture.page }&query-9821-page=2` );
		const next = page.locator( 'a.wp-block-query-pagination-next' );
		await expect( next ).toHaveAttribute( 'aria-label', /.+/ );
		await expect( next.locator( '.odpi-icon' ) ).toHaveAttribute( 'aria-hidden', 'true' );
		await expect( next ).toHaveText( '' );
		expect( await next.locator( 'span' ).evaluate( ( node ) => getComputedStyle( node ).marginInlineStart ) ).toBe( '0px' );
	} finally {
		cli( 'eval', `wp_update_post(array('ID' => ${ fixture.page }, 'post_content' => get_option('odpi_e2e_original_content'))); delete_option('odpi_e2e_original_content');` );
	}
} );

test( '日本語と英語のUIを表示できる', async ( { page } ) => {
	cli( 'eval', "update_option('odpi_e2e_original_locale', get_user_meta(1, 'locale', true));" );
	try {
		await login( page );
		for ( const [ locale, label, alignmentLabel, imageLabel ] of [
			[ 'ja', 'カスタムアイコンを使用', 'アイコンの上下揃え', '画像を選択' ],
			[ 'en_US', 'Use custom icons', 'Icon vertical alignment', 'Choose image' ],
		] ) {
			cli( 'user', 'meta', 'update', '1', 'locale', locale );
			await page.goto( `/wp-admin/post.php?post=${ fixture.page }&action=edit` );
			await expect.poll( () => page.evaluate( () => !! window.wp?.data?.select( 'core/block-editor' )?.getBlocks()?.length ) ).toBe( true );
			await page.evaluate( () => wp.data.dispatch( 'core/preferences' ).set( 'core/edit-post', 'welcomeGuide', false ) );
			await selectPagination( page );
			await expect( page.getByRole( 'checkbox', { name: label, exact: true } ) ).toBeChecked();
			await expect( page.getByLabel( alignmentLabel, { exact: true } ) ).toBeVisible();
			await expect( page.getByRole( 'button', { name: imageLabel, exact: true } ) ).toHaveCount( 2 );
			await page.screenshot( { path: `test-results/editor-${ locale }.png`, fullPage: true } );
		}
	} finally {
		cli( 'eval', "update_user_meta(1, 'locale', get_option('odpi_e2e_original_locale', '')); delete_option('odpi_e2e_original_locale');" );
	}
} );


test( '投稿ナビゲーションのアイコン選択・サイズ・保存・標準設定への復帰', async ( { page } ) => {
	const errors = [];
	page.on( 'pageerror', ( error ) => errors.push( error.message ) );
	await login( page );
	await page.goto( `/wp-admin/post.php?post=${ fixture.navigationPost }&action=edit` );
	await expect.poll( () => page.evaluate( () => !! window.wp?.data?.select( 'core/block-editor' )?.getBlocks()?.length ) ).toBe( true );
	await page.evaluate( () => {
		wp.data.dispatch( 'core/preferences' ).set( 'core/edit-post', 'welcomeGuide', false );
		const block = wp.data.select( 'core/block-editor' ).getBlocks()[ 0 ];
		wp.data.dispatch( 'core/block-editor' ).selectBlock( block.clientId );
		wp.data.dispatch( 'core/interface' ).enableComplementaryArea( 'core', 'edit-post/block' );
	} );
	const size = page.getByLabel( /^(Icon size|アイコンサイズ)$/ );
	await expect( size ).toHaveValue( '32' );
	const unit = page.getByLabel( /^(Size unit|サイズの単位)$/ );
	await unit.selectOption( 'em' );
	await size.fill( '1.5' );
	await expect.poll( () => page.evaluate( () => wp.data.select( 'core/block-editor' ).getBlocks()[ 0 ].attributes.odpiIconSize ) ).toBe( '1.5em' );
	await size.fill( '' );
	await expect( unit ).toHaveValue( 'em' );
	await unit.selectOption( 'px' );
	await size.fill( '40' );
	await page.getByRole( 'button', { name: /Choose icon|アイコンを選択/ } ).click();
	const modal = page.getByRole( 'dialog' );
	await modal.getByRole( 'tab', { name: 'ODPI E2E Collection', exact: true } ).click();
	await modal.getByRole( 'searchbox' ).fill( 'test-1199' );
	await modal.getByRole( 'button', { name: 'odpi-e2e/test-1199', exact: true } ).click();
	const previewSize = () => page.evaluate( () => {
		const doc = document.querySelector( 'iframe[name="editor-canvas"]' )?.contentDocument || document;
		const arrow = doc.querySelector( '.odpi-preview .wp-block-post-navigation-link__arrow-previous' );
		return arrow ? getComputedStyle( arrow ).width : '';
	} );
	await expect.poll( previewSize ).toBe( '40px' );
	const iconOnly = page.getByRole( 'checkbox', { name: /Show icon only|アイコンのみ表示/ } );
	await iconOnly.check();
	await expect.poll( () => page.evaluate( () => {
		const doc = document.querySelector( 'iframe[name="editor-canvas"]' )?.contentDocument || document;
		const block = doc.querySelector( '.odpi-post-icon-only.wp-block-post-navigation-link' );
		return block ? getComputedStyle( block.querySelector( 'a' ) ).width : '';
	} ) ).toBe( '1px' );
	await page.evaluate( () => {
		wp.data.dispatch( 'core/block-editor' ).selectBlock( wp.data.select( 'core/block-editor' ).getBlocks()[ 1 ].clientId );
	} );
	await iconOnly.check();

	await page.evaluate( async () => { await wp.data.dispatch( 'core/editor' ).savePost(); } );
	await page.reload();
	await expect.poll( () => page.evaluate( () => wp.data.select( 'core/block-editor' ).getBlocks()[ 0 ]?.attributes.odpiIconSize ) ).toBe( '40px' );
	const saved = await page.evaluate( () => wp.data.select( 'core/block-editor' ).getBlocks()[ 0 ].attributes );
	expect( saved.odpiIcon ).toBe( 'odpi-e2e/test-1199' );
	expect( saved.arrow ).toBe( 'none' );
	expect( saved.odpiIconOnly ).toBe( true );
	await page.goto( `/?p=${ fixture.navigationPost }` );
	const previous = page.locator( '.wp-block-post-content .post-navigation-link-previous' );
	await expect( previous.locator( '.odpi-icon' ) ).toHaveCSS( 'width', '40px' );
	await expect( previous.locator( 'a' ) ).toHaveAttribute( 'rel', 'prev' );
	const next = page.locator( '.wp-block-post-content .post-navigation-link-next .odpi-icon' );
	await expect( next ).toHaveCount( 1 );
	expect( await next.evaluate( ( icon ) => parseFloat( getComputedStyle( icon ).width ) / parseFloat( getComputedStyle( icon ).fontSize ) ) ).toBeCloseTo( 2 );
	for ( const [ direction, label ] of [ [ 'previous', '前の投稿' ], [ 'next', '次の投稿' ] ] ) {
		const link = page.locator( `.wp-block-post-content .post-navigation-link-${ direction } a.odpi-post-icon-only` );
		await expect( link ).toHaveAccessibleName( label );
		await expect( link.locator( 'svg.odpi-icon' ) ).toBeVisible();
		await expect( link.locator( 'span.odpi-post-link-text' ) ).toHaveCSS( 'width', '1px' );
		const href = await link.getAttribute( 'href' );
		if ( direction === 'previous' ) {
			await link.locator( 'svg' ).click();
		} else {
			await link.focus();
			await page.keyboard.press( 'Enter' );
		}
		await expect( page ).toHaveURL( href );
		await page.goto( `/?p=${ fixture.navigationPost }` );
	}
	await page.goto( `/wp-admin/post.php?post=${ fixture.navigationPost }&action=edit` );
	await expect.poll( () => page.evaluate( () => !! wp.data.select( 'core/block-editor' ).getBlocks().length ) ).toBe( true );
	await page.evaluate( () => {
		wp.data.dispatch( 'core/block-editor' ).selectBlock( wp.data.select( 'core/block-editor' ).getBlocks()[ 0 ].clientId );
	} );
	await size.fill( '' );
	await expect.poll( () => page.evaluate( () => wp.data.select( 'core/block-editor' ).getBlocks()[ 0 ].attributes.odpiIconSize ) ).toBe( '' );
	const toggle = page.getByRole( 'checkbox', { name: /Use custom icons|カスタムアイコンを使用/ } );
	await toggle.uncheck();
	await page.evaluate( async () => { await wp.data.dispatch( 'core/editor' ).savePost(); } );
	await page.goto( `/?p=${ fixture.navigationPost }` );
	await expect( previous.locator( 'svg' ) ).toHaveCount( 0 );
	await expect( previous.locator( '[class*="__arrow-"]' ) ).toHaveCount( 0 );
	await expect( previous.locator( 'a' ) ).toHaveCount( 1 );
	await page.screenshot( { path: 'test-results/post-navigation.png', fullPage: true } );
	expect( errors ).toEqual( [] );
} );
