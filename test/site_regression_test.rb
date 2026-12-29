require 'bundler/setup'
require 'minitest/autorun'
require 'cgi'
require 'date'
require 'jekyll'
require 'tmpdir'
require 'pathname'
require 'yaml'

Encoding.default_external = Encoding::UTF_8

class SiteRegressionTest < Minitest::Test
  ROOT = Pathname(__dir__).join('..').expand_path

  def test_posts_have_parseable_front_matter_and_no_obsidian_template_residue
    ROOT.join('_posts').glob('*.md').each do |post|
      content = post.read(encoding: 'UTF-8')
      front_matter = content[/\A---\n(.*?)\n---\n/m, 1]
      refute_nil front_matter, "missing front matter in #{post}"
      parsed = YAML.safe_load(front_matter, permitted_classes: [Date, Time], aliases: true)
      assert_kind_of Hash, parsed, "front matter did not parse into a hash for #{post}"
      refute_match(/<%\s*tp\./, content, "obsidian template residue still present in #{post}")
    end
  end

  def test_google_analytics_include_is_guarded_for_blank_config
    analytics = ROOT.join('_includes/google-analytics.html').read(encoding: 'UTF-8')
      .gsub(/\s+/, ' ')
      .strip

    assert_includes analytics, "site.google_analytics != ''"
    assert_match(/\{\% if .*site\.google_analytics.*\%\}/, analytics)
    assert_match(/\{\% endif \%\}\s*\z/, analytics)
  end

  def test_built_site_metadata_and_public_files
    Dir.mktmpdir('site-test-') do |destination|
      config = Jekyll.configuration('source' => ROOT.to_s, 'destination' => destination, 'quiet' => true)
      Jekyll::Site.new(config).process
      output = Pathname(destination)

      %w[index about about-en work teaching contact personal-ai-literacy books-that-left-thoughts].each do |slug|
        file = "#{slug}.html"
        html = output.join(file).read
        front_matter = ROOT.join(file).read[/\A---\n(.*?)\n---\n/m, 1]
        description = YAML.safe_load(front_matter)['description']
        descriptions = html.scan(/<meta name="description" content="([^"]*)"/).flatten
        assert_equal [description], descriptions.map { |value| CGI.unescapeHTML(value) }, file
        assert_equal 1, html.scan(/<link rel="canonical"/).size, file
        assert_equal ['summary_large_image'], html.scan(/<meta name="twitter:card" content="([^"]*)"/).flatten, file
        assert_equal 1, html.scan(/<meta property="og:image"/).size, file
        assert_equal 1, html.scan(/<h1\b/).size, file
        assert_includes html, 'href="#main-content"'
        assert_includes html, 'href="/hosungtube/" class="tube-nav"'
        assert_includes html, '호성튜브', file
        assert_includes html, 'id="main-content"', file
        assert_includes html, 'href="https://github.com/sponsors/indra622"', file
        refute_match(/\u00b7|&middot;|&#183;/i, html, file)
      end

      %w[about about-en].each do |slug|
        html = output.join("#{slug}.html").read
        %w[about about-en].each do |target|
          canonical = output.join("#{target}.html").read[/<link rel="canonical" href="([^"]+)"/, 1]
          assert_includes html, %(hreflang="#{target == 'about' ? 'ko' : 'en'}" href="#{canonical}")
        end
      end
      refute_includes output.join('index.html').read, '<link rel="alternate" hreflang='
      refute output.join('PORTFOLIO_CONTENT_TODO.md').exist?
      refute output.join('test').exist?
      refute output.join('DESIGN.md').exist?
      assert output.join('og/hosung.png').file?
      assert output.join('404.html').file?
      assert_includes output.join('about.html').read, '박사과정에서 9개, 석사과정에서 4개'
      assert_includes output.join('about-en.html').read, 'nine government and industry speech recognition projects'
      assert_includes output.join('contact.html').read, 'https://www.linkedin.com/in/parkhosung'
      assert_includes output.join('contact.html').read, 'https://www.linkedin.com/in/indra622'

      home = output.join('index.html').read
      work = output.join('work.html').read
      assert_includes home, 'id="tube-today"'
      refute_includes home, 'youtube.com/embed'
      assert output.join('hosungtube/daily.json').file?
      refute_includes home, 'VoxDelta'
      refute_includes home, 'CEO 에이전트'
      %w[ai-advisor sales-management-insight].each { |id| assert_includes home, %(href="/work##{id}") }
      %w[ceo-agent sales-pi].each { |id| assert_includes work, %(id="#{id}") }
      assert_includes home, 'href="/teaching#teaching-sample-title"'
      assert_includes home, 'href="/2020/12/19/let-us-explore-perplexity.html#entropy"'
      assert_includes output.join('teaching.html').read, 'id="teaching-sample-title"'
      data = YAML.safe_load(ROOT.join('_data/work.yml').read)
      (data['items'] + data['projects']).each do |item|
        assert_includes work, %(id="#{item['id']}")
        assert_includes CGI.unescapeHTML(work), item['title']
        assert_includes work, item['url'] if item['url']
      end
      %w[about about-en].zip(%w[Hosung_CV.pdf Hosung_CV_EN.pdf]).each do |slug, pdf|
        assert_includes output.join("#{slug}.html").read, %(href="/misc/#{pdf}")
        assert_equal ROOT.join('misc', pdf).binread, output.join('misc', pdf).binread
      end
      assert output.join('posts/page2/index.html').file?
      assert_includes output.join('2020/12/19/let-us-explore-perplexity.html').read, 'id="entropy"'
      refute output.join('2020/12/24/let-us-study-mfcc.html').exist?
    end
  end

  def test_primary_pages_define_explicit_descriptions
    {
      'index.html' => 'AI engineer at Samsung Fire & Marine Insurance, working on agents, process improvement, and internal AI education.',
      'work.html' => 'Selected work by Hosung Park, including AI tools for insurance sales, AI agents, and speech projects.',
      'teaching.html' => 'Internal AI teaching by Hosung Park, including Claude Code sessions for executives and speech recognition courses.',
      'about.html' => 'Profile of Hosung Park, covering AI engineering, OpenClaw contributions, career, and teaching experience.',
      'about-en.html' => 'English profile for Hosung Park, covering AI engineering, OpenClaw contributions, speech recognition, and NLP work.',
      'contact.html' => 'Contact links for Hosung Park, including email and public social profiles.',
      'books-that-left-thoughts.html' => 'Reading notes and reflections from books that left a lasting impression.',
      'personal-ai-literacy.html' => 'Notes from 직접 쓰는 AI교양, a series reading AI papers and tech reports firsthand.'
    }.each do |relative_path, expected_description|
      front_matter = ROOT.join(relative_path).read(encoding: 'UTF-8')[/\A---\n(.*?)\n---\n/m, 1]
      parsed = YAML.safe_load(front_matter, permitted_classes: [Date, Time], aliases: true)

      assert_equal expected_description, parsed['description'], "unexpected description in #{relative_path}"
    end
  end

  def test_target_pages_no_longer_embed_style_blocks
    [
      ROOT.join('_layouts/default.html'),
      ROOT.join('books-that-left-thoughts.html'),
      ROOT.join('personal-ai-literacy.html')
    ].each do |file|
      refute_match(/<style>/i, file.read(encoding: 'UTF-8'), "inline style block still present in #{file}")
    end
  end

  def test_shared_scss_contains_extracted_page_styles
    styles = ROOT.join('_sass/_feature-pages.scss').read(encoding: 'UTF-8')
    %w[
      .history
      .section-intro
      .series-backlink
      .reading-link
      .post-body
    ].each do |selector|
      assert_includes styles, selector, "missing extracted selector #{selector}"
    end
  end

  def test_main_navigation_matches_approved_information_architecture
    nav = YAML.safe_load(ROOT.join('_data/navigation.yml').read(encoding: 'UTF-8'))

    assert_equal %w[About Work Teaching Writing HosungTube Contact],
                 nav['main'].map { |item| item['title'] },
                 'main navigation no longer matches the approved Work/Teaching/Writing/HosungTube/Contact structure'
    assert_equal %w[소개 작업 교육 연재 호성튜브 연락], nav['main'].map { |item| item['ko'] }

    writing = nav['main'].find { |item| item['title'] == 'Writing' }
    assert_equal '/personal-ai-literacy', writing['url'], 'Writing should link to the 직접 쓰는 AI교양 page'

    refute_includes nav['main'].map { |item| item['title'] }, 'English',
                    'English belongs in the language toggle, not the main menu'
    assert_equal '/about-en', nav.dig('language', 'en', 'url')
    assert_equal '/about', nav.dig('language', 'ko', 'url')
  end

  def test_navbar_renders_navigation_data_and_language_toggle
    navbar = ROOT.join('_includes/navbar.html').read(encoding: 'UTF-8')

    assert_includes navbar, 'site.data.navigation.main'
    assert_includes navbar, 'lang-toggle'
    assert_match(/aria-current="page"/, navbar)
  end

  def test_work_data_only_lists_the_approved_projects
    work = YAML.safe_load(ROOT.join('_data/work.yml').read(encoding: 'UTF-8'))

    assert_equal ['AI Advisor', '영업관리인사이트', 'CEO 에이전트', 'VoxDelta'], work['items'].map { |item| item['title'] }

    work['items'].each do |item|
      assert_includes %w[published draft], item['status'], "unexpected status for #{item['title']}"
      refute_empty item['id'].to_s, "missing anchor id for #{item['title']}"
      next unless item['status'] == 'draft'

      refute_empty item['note'].to_s, "draft work item #{item['title']} must explain what is still missing"
    end

    assert_equal ['OpenClaw Contributor', 'Local Second Brain', 'Docling 문서 기여',
                  'TimesFM 3 성능 비교', 'TCP_eval', 'Qwen Hybrid Interpretability',
                  'Simplenote와 Threads 글을 네이버 블로그 초안으로 옮기는 도구', 'System One, Jev 모델 스터디',
                  '업무별 AI 모델 벤치마크 탐색', 'Discord 음성 에이전트 실험',
                  '에이전트 작업 배정 비교 실험'],
                 work['projects'].map { |item| item['title'] }

    public_repos = %w[
      https://github.com/openclaw/openclaw/pull/181592
      https://github.com/indra622/local-second-brain
      https://github.com/docling-project/docling/pull/5212
      https://github.com/indra622/timesfm3-test
      https://indra622.github.io/studies/model-benchmarks-2026-11-v01/
      https://indra622.github.io/labs/agent-routing-v04/
      https://github.com/indra622/simplenote-to-naver-drafts
    ]
    work['projects'].each do |item|
      next if item['url'].nil?

      assert_includes public_repos, item['url'], "only public repositories may be linked (#{item['title']})"
    end
  end

  def test_home_hides_only_items_marked_show_on_home_false
    work = YAML.safe_load(ROOT.join('_data/work.yml').read(encoding: 'UTF-8'))
    hidden = work['items'].select { |item| item['show_on_home'] == false }.map { |item| item['title'] }

    assert_equal ['CEO 에이전트', 'VoxDelta'], hidden, 'only CEO 에이전트 and VoxDelta should be hidden from the home page'
    assert_includes ROOT.join('index.html').read(encoding: 'UTF-8'), 'item.show_on_home == false'
  end

  def test_teaching_links_to_static_workshop_lecture_sample
    sample_path = 'lectures/harness-engineering-workshop-v25.html'
    sample = ROOT.join(sample_path)

    assert sample.file?, "missing lecture sample #{sample_path}"
    refute sample.read(encoding: 'UTF-8').start_with?('---'), 'lecture sample must stay a static file without front matter'
    assert_includes ROOT.join('teaching.html').read(encoding: 'UTF-8'), "'/#{sample_path}' | relative_url"
  end

  def test_books_series_has_public_excerpts_and_stays_under_the_writing_menu
    nav = YAML.safe_load(ROOT.join('_data/navigation.yml').read(encoding: 'UTF-8'))
    writing = YAML.safe_load(ROOT.join('_data/writing.yml').read(encoding: 'UTF-8'))

    books = writing['series'].find { |item| item['url'] == '/books-that-left-thoughts' }
    refute_nil books, 'books series should stay registered'

    next_menu_titles = nav['main'].map { |item| item['title'] }
    refute_includes next_menu_titles, '책이 남긴 생각'

    assert_equal true, books['has_public_posts']
    page = ROOT.join('books-that-left-thoughts.html').read(encoding: 'UTF-8')
    assert_operator page.scan('<article class="work-item"').size, :>=, 1
  end

  def test_pages_declare_a_language_and_avoid_inflated_wording
    banned = ['AI 리더', 'AI Enablement']

    ROOT.glob('*.html').each do |file|
      next if file.basename.to_s.start_with?('google')

      content = file.read(encoding: 'UTF-8')
      front_matter = content[/\A---\n(.*?)\n---\n/m, 1]
      next if front_matter.nil?

      parsed = YAML.safe_load(front_matter, permitted_classes: [Date, Time], aliases: true)
      refute_nil parsed['lang'], "missing lang front matter in #{file.basename}"

      banned.each do |phrase|
        refute_includes content, phrase, "inflated wording #{phrase.inspect} in #{file.basename}"
      end
    end
  end
end
