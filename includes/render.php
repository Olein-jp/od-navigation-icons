<?php
/**
 * コアのリンクを保持したアイコン描画。
 *
 * @package OD_Navigation_Icons
 */

/**
 * 識別子と公開コレクションを検証して登録済みSVGを取得する。
 *
 * @param string $name アイコン識別子.
 * @param string $size アイコンの寸法.
 * @return string
 */
function odpi_get_icon( $name, $size = '' ) {
	if ( ! is_string( $name ) || ! preg_match( '~^[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?/[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?$~', $name ) || ! function_exists( 'wp_get_icon' ) ) {
		return '';
	}
	$collection = WP_Icon_Collections_Registry::get_instance()->get_registered( explode( '/', $name )[0] );
	if ( ! $collection || ( isset( $collection['public'] ) && ! $collection['public'] ) ) {
		return '';
	}
	$svg  = wp_get_icon(
		$name,
		array(
			'size'  => 24,
			'class' => 'odpi-icon',
		)
	);
	$size = odpi_icon_size( $size );
	if ( '' !== $size && '' !== $svg ) {
		$p = new WP_HTML_Tag_Processor( $svg );
		if ( $p->next_tag( 'SVG' ) ) {
			$p->set_attribute( 'style', '--odpi-icon-size:' . $size );
			$svg = $p->get_updated_html();
		}
	}
	return $svg;
}

/**
 * 添付画像を取得し、リンク内の装飾として描画する。
 *
 * @param int    $image_id 添付ファイルID.
 * @param string $size アイコンの寸法.
 * @return string
 */
function odpi_get_image_icon( $image_id, $size ) {
	if ( ! is_int( $image_id ) || $image_id < 1 ) {
		return '';
	}
	$image = get_post( $image_id );
	if ( ! $image || 'attachment' !== $image->post_type || ! in_array( $image->post_status, array( 'inherit', 'publish' ), true ) || ! wp_attachment_is_image( $image_id ) ) {
		return '';
	}
	$url = wp_get_attachment_image_url( $image_id, 'medium' );
	if ( ! $url ) {
		return '';
	}
	$url  = esc_url( $url );
	$size = odpi_icon_size( $size );
	if ( '' === $url ) {
		return '';
	}
	return '<img class="odpi-icon" src="' . $url . '" alt="" aria-hidden="true"' . ( '' === $size ? '' : ' style="--odpi-icon-size:' . esc_attr( $size ) . '"' ) . ' />';
}

/**
 * 正の数値と許可した単位だけを寸法として受け付ける。
 *
 * @param mixed $size 保存された寸法.
 * @return string
 */
function odpi_icon_size( $size ) {
	return is_string( $size ) && preg_match( '/^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)(?:px|em|rem)$/D', $size ) && (float) $size > 0 ? $size : '';
}

/**
 * 中央揃え以外の配置を矢印のラッパーに追加する。
 *
 * @param WP_HTML_Tag_Processor $processor 矢印の span を指すプロセッサー.
 * @param mixed                 $alignment 保存された配置.
 */
function odpi_add_arrow_alignment( $processor, $alignment ) {
	if ( in_array( $alignment, array( 'top', 'bottom' ), true ) ) {
		$processor->add_class( 'odpi-icon-align-' . $alignment );
	}
}

/**
 * HTML APIで確認した標準矢印のテキストトークンだけを置換する。
 *
 * @param string $html コアの出力.
 * @param string $icon 検証済みのアイコンHTML.
 * @param string $direction previous または next.
 * @param bool   $icon_only ラベルなしの場合の余白を除く.
 * @param string $alignment アイコンの上下揃え.
 * @return string
 */
function odpi_replace_arrow( $html, $icon, $direction, $icon_only = false, $alignment = 'center' ) {
	if ( '' === $html || ( '' === $icon && ! $icon_only ) ) {
		return $html;
	}
	$p = new WP_HTML_Tag_Processor( $html );
	if ( ! $p->next_tag(
		array(
			'tag_name'   => 'A',
			'class_name' => 'wp-block-query-pagination-' . $direction,
		)
	) || ! $p->next_tag( array( 'tag_closers' => 'visit' ) ) || $p->is_tag_closer() || 'SPAN' !== $p->get_tag() || ! $p->has_class( 'wp-block-query-pagination-' . $direction . '-arrow' ) ) {
		return $html;
	}
	if ( $icon_only ) {
		$p->add_class( 'odpi-no-label' );
	}
	if ( '' !== $icon ) {
		odpi_add_arrow_alignment( $p, $alignment );
	}
	if ( ! $p->next_token() || '#text' !== $p->get_token_type() || ! in_array( trim( $p->get_modifiable_text() ), array( '←', '→', '«', '»' ), true ) ) {
		return $html;
	}
	// 内部HTMLの挿入APIはないため、一意なテキストを経由して境界を保持する.
	$marker = 'ODPI_ICON_' . wp_unique_id();
	while ( str_contains( $html, $marker ) ) {
		$marker = 'ODPI_ICON_' . wp_unique_id();
	}
	if ( '' !== $icon ) {
		$p->set_modifiable_text( $marker );
	}
	if ( ! $p->next_token() || 'SPAN' !== $p->get_tag() || ! $p->is_tag_closer() ) {
		return $html;
	}
	return '' === $icon ? $p->get_updated_html() : str_replace( $marker, $icon, $p->get_updated_html() );
}

/**
 * 子ブロックの標準矢印を差し替える。
 *
 * @param string   $html コア出力.
 * @param array    $parsed 解析済みブロック.
 * @param WP_Block $block ブロックインスタンス.
 * @return string
 */
function odpi_render_icon( $html, $parsed, $block ) {
	if ( empty( $block->context['od-navigation-icons/odpiEnabled'] ) ) {
		return $html;
	}
	$previous  = 'core/query-pagination-previous' === $parsed['blockName'];
	$prefix    = $previous ? 'od-navigation-icons/odpiPrevious' : 'od-navigation-icons/odpiNext';
	$image_id  = $block->context[ $prefix . 'ImageId' ] ?? 0;
	$size      = $block->context['od-navigation-icons/odpiIconSize'] ?? '';
	$icon      = $image_id ? odpi_get_image_icon( $image_id, $size ) : odpi_get_icon( $block->context[ $prefix . 'Icon' ] ?? '', $size );
	$icon_only = isset( $block->context['showLabel'] ) && ! $block->context['showLabel'];
	$alignment = $block->context['od-navigation-icons/odpiIconAlignment'] ?? 'center';
	return odpi_replace_arrow( $html, $icon, $previous ? 'previous' : 'next', $icon_only, $alignment );
}
add_filter( 'render_block_core/query-pagination-previous', 'odpi_render_icon', 10, 3 );
add_filter( 'render_block_core/query-pagination-next', 'odpi_render_icon', 10, 3 );

/**
 * 投稿ナビゲーションの矢印を差し替え、アイコンのみ表示に対応する。
 *
 * @param string $html コア出力.
 * @param array  $parsed 解析済みブロック.
 * @return string
 */
function odpi_render_post_icon( $html, $parsed ) {
	$attributes = $parsed['attrs'];
	if ( empty( $attributes['odpiEnabled'] ) ) {
		return $html;
	}
	$icon_only = ! empty( $attributes['odpiIconOnly'] );
	$image_id  = $attributes['odpiImageId'] ?? 0;
	$size      = $attributes['odpiIconSize'] ?? '';
	$icon      = $image_id ? odpi_get_image_icon( $image_id, $size ) : odpi_get_icon( $attributes['odpiIcon'] ?? '', $size );
	if ( '' === $icon && ! $icon_only ) {
		return $html;
	}
	$direction = 'previous' === ( $attributes['type'] ?? 'next' ) ? 'previous' : 'next';
	$p         = new WP_HTML_Tag_Processor( $html );
	if ( ! $p->next_tag(
		array(
			'tag_name'   => 'DIV',
			'class_name' => 'wp-block-post-navigation-link',
		)
	) ) {
		return $html;
	}
	// コアの矢印はリンクの兄弟要素。ラベル内の同名クラスには触れない.
	if ( 'next' === $direction ) {
		if ( ! $p->next_tag( array( 'tag_closers' => 'visit' ) ) || $p->is_tag_closer() || 'A' !== $p->get_tag() ||
			! $p->next_tag(
				array(
					'tag_name'    => 'A',
					'tag_closers' => 'visit',
				)
			) || ! $p->is_tag_closer() ) {
			return $html;
		}
	}
	if ( ! $p->next_tag( array( 'tag_closers' => 'visit' ) ) || $p->is_tag_closer() || 'SPAN' !== $p->get_tag() ||
		! $p->has_class( 'wp-block-post-navigation-link__arrow-' . $direction ) ) {
		return $html;
	}
	if ( '' !== $icon ) {
		odpi_add_arrow_alignment( $p, $attributes['odpiIconAlignment'] ?? 'center' );
	}
	if ( ! $p->next_token() || '#text' !== $p->get_token_type() ||
		! in_array( trim( $p->get_modifiable_text() ), array( '←', '→', '«', '»' ), true ) ) {
		return $html;
	}
	$marker = 'ODPI_ICON_' . wp_unique_id();
	while ( str_contains( $html, $marker ) ) {
		$marker = 'ODPI_ICON_' . wp_unique_id();
	}
	$arrow = $p->get_modifiable_text();
	$p->set_modifiable_text( $marker );
	if ( ! $p->next_token() || 'SPAN' !== $p->get_tag() || ! $p->is_tag_closer() ) {
		return $html;
	}
	$output = $p->get_updated_html();
	if ( $icon_only ) {
		$output = odpi_post_icon_only( $output, $marker, $direction );
	}
	return str_replace( $marker, '' !== $icon ? $icon : esc_html( $arrow ), $output );
}
add_filter( 'render_block_core/post-navigation-link', 'odpi_render_post_icon', 10, 2 );

/**
 * 検証済みのコア矢印をアンカー内へ移し、元のリンク文字を読み上げ用に残す。
 *
 * @param string $html 矢印を一意なマーカーへ置換したHTML.
 * @param string $marker 矢印テキストのマーカー.
 * @param string $direction previous または next.
 * @return string
 */
function odpi_post_icon_only( $html, $marker, $direction ) {
	// コアの単一wrapper・矢印span・リンクという構造だけを扱う.
	$arrow = '(<span\b[^>]*>' . preg_quote( $marker, '~' ) . '</span>)';
	$link  = '(<a\b[^>]*>)(.*?)(</a>)';
	$parts = 'previous' === $direction ? $arrow . $link : $link . $arrow;
	if ( ! preg_match( '~\A(<div\b[^>]*>)' . $parts . '(</div>)\z~s', $html, $matches ) ) {
		return $html;
	}
	$previous = 'previous' === $direction;
	$opening  = $matches[ $previous ? 3 : 2 ];
	$label    = $matches[ $previous ? 4 : 3 ];
	$icon     = $matches[ $previous ? 2 : 5 ];
	// 空白だけのカスタムラベルでもリンクの目的を読み上げられるようにする.
	if ( '' === trim( html_entity_decode( wp_strip_all_tags( $label ), ENT_QUOTES | ENT_HTML5, 'UTF-8' ) ) ) {
		$label = esc_html( 'previous' === $direction ? __( 'Previous post', 'od-navigation-icons' ) : __( 'Next post', 'od-navigation-icons' ) );
	}
	$p = new WP_HTML_Tag_Processor( $opening );
	if ( ! $p->next_tag( 'A' ) ) {
		return $html;
	}
	$p->add_class( 'odpi-post-icon-only' );
	return $matches[1] . $p->get_updated_html() . $icon . '<span class="odpi-post-link-text">' . $label . '</span></a>' . $matches[6];
}
